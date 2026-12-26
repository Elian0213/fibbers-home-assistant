/* A TV remote over `remote.send_command`. The command names follow the entity's
 * integration; `device:` overrides that guess and `commands:` a single key. The d-pad is
 * one SVG donut with four real annular sectors, as a clip-path cuts off the corners.
 * Without a volume level the slider is a scrub strip. A top-level
 * `entity:`/`media_player:` is a card with one device. */
import {
  LitElement,
  html,
  unsafeCSS,
  nothing,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { SlideBar } from "@/foundation/slider";
import { entityToggles, type Toggle } from "@/foundation/switch";
import { property, state } from "lit/decorators.js";
import { ref } from "lit/directives/ref.js";

import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { pickEntity, store, moreInfo } from "@shared/util";
import { setLightBrightness } from "@shared/actions";
import { cx } from "@/foundation/variants";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import { SlideController, type SlideHost } from "./slide-controller";
// Real component CSS (SVG donut sectors, container queries, hover chains) — genuinely
// CSS-shaped styling utilities can't express. Vite inlines it; one-file bundle unchanged.
import remoteCss from "./remote.css?inline";
import "@shared/icon";
import {
  deviceKind,
  cmdFor,
  deviceUnavail,
  playbackInfo,
  powerPlan,
  volumeEntityId,
  volumeDelegated,
  volumeLevel,
} from "./device";
import { ctlBounds, ctlRawValue, ctlSnap } from "./ctl-math";
import { resolveTouchpadOptions } from "./touchpad-math";
import { TouchpadController } from "./touchpad-controller";
import { RailSwipe } from "./rail-swipe";

import {
  EDITOR_SCHEMA,
  validateRemoteConfig,
  sliderControlEntities,
  persistKey,
  type RemoteDevice,
  type RemoteConfig,
} from "./config";
import type { RemoteHost } from "./host";
import { renderSwitcher } from "./components/header";
import { renderDpad, showsHero } from "./components/dpad";
import { renderStatus } from "./components/now-playing";
import { renderNav, renderTransport } from "./components/transport";
import { renderVolRow, renderChannelRow } from "./components/volume";
import { renderSources, renderControls } from "./components/panel";
import { makePeekHost } from "./peek-host";
import { DpadSwipe } from "./dpad-swipe";
import { VolumeScrub } from "./volume-scrub";
import { remoteKey } from "./keyboard";
import { nativeTouch, nativeTouchReady } from "./native-touch";
import { runPowerSteps } from "./power";

/**
 * fibbers-remote — a TV/speaker remote over `remote.send_command` with per-platform
 * command names derived from the entity's integration; holds several `devices:` and
 * switches between them with a segmented tablist.
 */
@registerCard(
  "fibbers-remote",
  "Fibbers Remote",
  "Universal remote — D-pad and buttons.",
  { docs: "cards-devices-media-remote" },
)
export class FibbersRemote
  extends LitElement
  implements LovelaceCard, RemoteHost, SlideHost
{
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: RemoteConfig;

  @state() private _sel = 0;

  @state() private _srcOpen = false;

  @state() private _flash: string | null = null;

  private _devices: RemoteDevice[] = [];

  private _platform = new Map<string, string>();

  private _warned = new Set<string>();

  private _restored = false;

  private _autoDone = false;

  /** The volume slider. */
  readonly vol = new SlideBar(this, {
    current: () => volumeLevel(this.volMp()),
    commit: (v) => this._volService("volume_set", { volume_level: v / 100 }),
    keyStep: 5,
  });

  private _touchpad?: TouchpadController;

  private _slide!: SlideController;

  private _railSwipe!: RailSwipe;

  // The neighbour device index staged beside the current one during a page swipe, or
  // null at rest. Only set while a horizontal drag is live (SlideController.peek), so
  // the deck renders a single panel except mid-slide.
  @state() private _slidePeek: number | null = null;

  // The tallest device panel seen so far; the deck reserves it so paging never
  // shrinks the card (only the current device renders, so heights differ per device).
  private _slideMinH = 0;

  @state() private _announce = "";

  @state() private _input: "" | "mouse" | "touch" = "";

  private _ctlOpen = new Map<string, boolean>();

  private _ctlSliders = new Map<string, SlideBar>();

  private _switches = new Map<string, ReturnType<typeof entityToggles>>();

  readonly swipe = new DpadSwipe(this);

  readonly scrub = new VolumeScrub(this);

  private _repeat: ReturnType<typeof setInterval> | null = null;

  private _clock?: ReturnType<typeof setInterval>;

  private _flashTimer?: ReturnType<typeof setTimeout>;

  private _onHidden?: () => void;

  static styles = [twSheet, unsafeCSS(remoteCss)];

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** HA calls this to seed a fresh card — pick a real remote so the default isn't empty. */
  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): RemoteConfig {
    return {
      type: "custom:fibbers-remote",
      entity: pickEntity(
        "remote",
        entities,
        entitiesFallback,
        "remote.example",
      ),
    };
  }

  /**
   * Validate + normalise the config into a device list; throws on a bad device so
   * the editor surfaces it. Restores the remembered device selection.
   */
  setConfig(config: RemoteConfig): void {
    // Validate + normalise to a device list (throws on a bad device, before any
    // state mutation, so a mid-edit invalid config leaves the working card intact).
    const devices = validateRemoteConfig(config);

    // While the old devices are still there: a value on its way is for them.
    if (this.config) this._resetTransient();
    this.config = config;
    this._devices = devices;
    // Per-entity platform resolution and warn-once sets — keyed so device B never
    // inherits device A's resolved command family.
    this._platform = this._platform || new Map();
    this._warned = this._warned || new Set();
    // Belt and braces: a live page swipe must not survive a re-config. Registered
    // here (not in _resetTransient) because select() calls _resetTransient mid-commit
    // — the slide's own `committing` guard makes even that safe, but this keeps the
    // abort off the per-switch path entirely.
    this._slide?.abort();
    this._slidePeek = null;
    // Re-measure the reserved height from scratch — the device list may have changed.
    this._slideMinH = 0;
    this._slide?.reserve(0);

    // Restore the remembered device (keyed on the list, so adding a device doesn't
    // restore a stale index). A restore suppresses auto_select.
    this._sel = 0;
    this._restored = false;
    if (config.remember !== false) {
      const saved = store.get<number | null>(persistKey(devices), null);
      if (Number.isInteger(saved) && saved! >= 0 && saved! < devices.length) {
        this._sel = saved!;
        this._restored = true;
      }
    }

    // Construct the touchpad controller once: HA calls setConfig per editor keystroke.
    // The adapter bridges the element's public API to the controller's TouchpadHost
    // and resolves the current device at call time, so it survives device switches.
    if (!this._touchpad)
      this._touchpad = new TouchpadController({
        addController: (c) => this.addController(c),
        removeController: (c) => this.removeController(c),
        updateComplete: this.updateComplete,
        requestUpdate: () => this.requestUpdate(),
        send: (k) => this.send(k, true),
        sendHold: (k) => this._sendHold(k),
        holdRepeat: (fn) => this.hold(fn),
        holdRelease: () => this.release(),
        mediaDo: (s, d) => this.mpDo(s, d),
        playback: () => playbackInfo(this.mp()),
        nativeTouchReady: () => nativeTouchReady(this.hass, this.dev()),
        nativeTouch: (mode, x, y) => this._nativeTouch(mode, x, y),
        unavail: () => this.unavail(),
        opts: () => resolveTouchpadOptions(this.dev().touchpad),
        debug: () => !!this.config.debug,
      });

    // Construct the page-swipe controller once (same reuse reason). The element IS
    // the SlideHost — `SlideHost extends ReactiveControllerHost`, so pass `this`.
    if (!this._slide) this._slide = new SlideController(this);

    // The rail's slide-to-switch gesture (same once-only construction; it reads
    // count/index/slideSelect off the element, the same trio the deck swipe uses).
    if (!this._railSwipe) this._railSwipe = new RailSwipe(this);
    this._railSwipe.abort(); // a live rail drag must not survive a re-config

    // Controls panel: per-select drawer state + a slider per light/number. Reuse the
    // sliders by entity, and drop those that are no longer configured.
    this._ctlOpen = this._ctlOpen || new Map();
    this._ctlSliders = this._ctlSliders || new Map();
    const wanted = sliderControlEntities(devices);
    for (const entity of wanted) {
      if (!this._ctlSliders.has(entity)) {
        this._ctlSliders.set(entity, this._makeCtlSlider(entity));
      }
    }
    for (const [entity, s] of this._ctlSliders) {
      if (wanted.has(entity)) continue;
      s.settle();
      this.removeController(s);
      this._ctlSliders.delete(entity);
    }
  }

  private _makeCtlSlider(entity: string): SlideBar {
    return new SlideBar(this, {
      range: () => ctlBounds(this.hass, entity),
      current: () => ctlRawValue(this.hass, entity),
      commit: (v) => this._ctlSvc(entity, ctlSnap(this.hass, entity, v)),
    });
  }

  private _resetTransient(): void {
    this._srcOpen = false;
    this._flash = null;
    this.swipe.cancel(); // an in-flight swipe must not carry across a device switch
    // The volume goes to the device on screen, so what is on its way goes out before
    // the switch: a value meant for device A can't land on B.
    this.vol.pointer.abort();
    this.vol.settle();
    // Drop any in-flight scrub gesture + its throttle timer / hold-repeat.
    this.scrub.reset();
    this.release();
    // Kill any live touchpad gesture (momentum/scrub/edge-repeat) so nothing bleeds
    // across a device switch (this funnels through _select) or a re-config.
    this._touchpad?.abort();
  }

  /** Release a held button when the tab hides, and track the pointer kind for hit-target sizing. */
  connectedCallback(): void {
    super.connectedCallback();
    this._onHidden = () => {
      if (document.hidden) {
        this.release();
        this._touchpad?.abort(); // momentum/scrub must not run in a hidden tab
        this._slide?.abort(); // a half-finished swipe must not resume on return
        this._railSwipe?.abort(); // nor a half-finished rail drag
      }
    };
    document.addEventListener("visibilitychange", this._onHidden);
    // `pointerType` is the only per-interaction signal that's ever right (not
    // `'ontouchstart' in window`, true in every Chromium build regardless of hardware).
    this.addEventListener("pointerdown", this._onInput, {
      capture: true,
      passive: true,
    });
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.release(); // a held button must not keep firing after unmount
    clearTimeout(this._flashTimer);
    this.scrub.stopTimer();
    clearInterval(this._clock);
    this._clock = undefined;
    if (this._onHidden)
      document.removeEventListener("visibilitychange", this._onHidden);
    this.removeEventListener("pointerdown", this._onInput, { capture: true });
  }

  // Last-input-wins pointer tracking → `data-input` on .card, which re-sizes the hit
  // targets (§C.1) for hybrids the media queries can't classify.
  private _onInput = (e: PointerEvent): void => {
    const kind = e.pointerType === "mouse" ? "mouse" : "touch";
    if (this._input !== kind) this._input = kind;
  };

  /** Re-resolve the platform when hass/device changes, and apply one-shot `auto_select: playing`. */
  updated(changed: PropertyValues): void {
    if (changed.has("hass") || changed.has("_sel")) this._resolvePlatform();
    // `auto_select: playing` applies once, on mount only — never mid-session (which
    // would yank the card out from under a thumb when a speaker starts playing) and
    // never over a remembered selection or an editor keystroke.
    if (
      !this._autoDone &&
      this.hass &&
      !this._restored &&
      this.config.auto_select === "playing"
    ) {
      this._autoDone = true;
      const { hass } = this;
      const i = this._devices.findIndex((d) => {
        const mp = d.media_player && hass.states[d.media_player];
        return mp && mp.state === "playing";
      });
      if (i >= 0) this.select(i);
    }
    this._reserveDeckHeight();
    // The strip's "12:40 / 43:45" advances once a second while something plays.
    const playing = this.mp()?.state === "playing";
    if (playing && !this._clock)
      this._clock = setInterval(() => this.requestUpdate(), 1000);
    else if (!playing && this._clock) {
      clearInterval(this._clock);
      this._clock = undefined;
    }
  }

  /** Open HA's more-info for an entity (the now-playing strip's tap). */
  openMoreInfo(entityId: string): void {
    moreInfo(this, entityId);
  }

  // Keep every device panel the same height so paging never shrinks the card. Only
  // the current device renders, so we grow a reserved min-height to the tallest panel
  // seen — measured here (after each render, incl. the mid-commit swap, so the incoming
  // panel is reserved before it slides in). Monotonic: it converges to the tallest
  // device after one pass and never shrinks. Reset in setConfig.
  private _reserveDeckHeight(): void {
    if (!this._slide || this._devices.length < 2) return;
    // Skip while a neighbour is staged: the surface then spans two panels, so its
    // height would be the taller of the two — over-reserving to a tall neighbour before
    // it's ever the current device. Non-peek renders (the common case) converge it.
    if (this._slidePeek != null) return;
    const h = this._slide.measure();
    if (h > this._slideMinH) {
      this._slideMinH = h;
      this._slide.reserve(h);
    }
  }

  // The current device's integration, so the default command family is right without
  // the user picking. Unknown platform → generic (needs `commands:`).
  private _resolvePlatform(): void {
    const d = this.dev();
    if (!d || !d.entity) return;
    const id = d.entity;
    if (this._platform.has(id) || !this.hass) return;
    // `hass.entities` isn't in the custom-card-helpers type; cast to reach it.
    const known = (
      this.hass as unknown as {
        entities?: Record<string, { platform?: string }>;
      }
    ).entities?.[id]?.platform;
    if (known) {
      this._platform.set(id, known);
      this.requestUpdate();
    }
  }

  // --- host contract (getters over @state/private fields) -------------

  /** The configured device list (read-only view for the switcher/header). */
  get devices(): RemoteDevice[] {
    return this._devices;
  }

  get sel(): number {
    return this._sel;
  }

  /** The key currently flashing (pressed or rejected), or null. */
  get flash(): string | null {
    return this._flash;
  }

  /** Whether the source-chip overflow drawer is open. */
  get srcOpen(): boolean {
    return this._srcOpen;
  }

  /** The touchpad gesture controller — constructed once in setConfig, before render. */
  get touchpad(): TouchpadController {
    return this._touchpad!;
  }

  /** The rail's slide-to-switch controller — constructed once in setConfig, before render. */
  get rail(): RailSwipe {
    return this._railSwipe;
  }

  toggleSrc(): void {
    this._srcOpen = !this._srcOpen;
  }

  // --- current device -------------------------------------------------

  /** The currently-selected device (empty object when none). */
  dev(): RemoteDevice {
    return (this._devices && this._devices[this._sel]) || {};
  }

  /** Switch to device `i`, tearing down anything transient from the old one. */
  select(i: number): void {
    if (i === this._sel || i < 0 || i >= this._devices.length) return;
    // Nothing from the old device may bleed onto the new one.
    this.release();
    this._resetTransient();
    this._sel = i;
    if (this.config.remember !== false) store.set(persistKey(this._devices), i);
  }

  // --- slide host (page-swipe between devices) -----------------------

  /** Slide host: how many devices the page gesture may move between (0 disables it). */
  count(): number {
    return this.config.swipe === false ? 0 : this._devices.length;
  }

  /** Slide host: the selected device index. */
  index(): number {
    return this._sel;
  }

  /** Slide host: whether a committed page change should tick. */
  haptics(): boolean {
    return resolveTouchpadOptions(this.dev().touchpad).haptics;
  }

  /**
   * Slide host: render the neighbouring device `i` beside the current one (so it's
   * already on screen as the track is dragged), or null to collapse back to a single
   * panel. Only ever set while a drag is live.
   */
  peek(i: number | null): void {
    this._slidePeek = i;
  }

  /**
   * Slide host: commit a page change and announce it to the live region. Only the
   * swipe path announces — the rail's click/keyboard path moves focus onto the newly
   * selected tab, which screen readers voice natively (announcing twice is worse).
   */
  slideSelect(i: number): void {
    this.select(i);
    const d = this._devices[i];
    this._announce = `${d?.name || `#${i + 1}`} — ${i + 1}/${this._devices.length}`;
  }

  /** The command family for a device (explicit `device:`, else resolved platform, else generic). */
  kindOf(d: RemoteDevice): string {
    return deviceKind(d, this._platform);
  }

  private _device(): string {
    return this.kindOf(this.dev());
  }

  /**
   * The command string for a logical key: `commands:` override, else the device
   * map. undefined → the platform can't do it (button won't render).
   */
  cmd(key: string): string | undefined {
    return cmdFor(this.dev(), this._device(), key);
  }

  mp(): HassEntity | null {
    const id = this.dev().media_player;
    return id && this.hass ? this.hass.states[id] : null;
  }

  /** The media_player this device's volume row drives (`volume_entity`, else its own). */
  volMp(): HassEntity | null {
    const id = volumeEntityId(this.dev());
    return id && this.hass ? this.hass.states[id] : null;
  }

  // The volume twin of `_mpService`, targeting volMp() rather than mp().
  private _volService(
    service: string,
    data?: Record<string, unknown>,
  ): Promise<void> {
    const mp = this.volMp();
    if (!mp || !this.hass) return Promise.resolve();
    return Promise.resolve(
      this.hass.callService("media_player", service, {
        entity_id: mp.entity_id,
        ...data,
      }),
    );
  }

  /** Fire-and-forget volume service; swallow the rejection so it isn't unhandled. */
  volDo(service: string, data?: Record<string, unknown>): void {
    this._volService(service, data).catch(() => {});
  }

  /** True when the volume row is driven by a different player than the device's own. */
  volDelegated(): boolean {
    return volumeDelegated(this.dev());
  }

  unavail(): boolean {
    return deviceUnavail(this.hass, this.dev());
  }

  // --- commands & services -------------------------------------------

  /**
   * Send a logical key over `remote.send_command`. A rejected send dies silently
   * in a fire-and-forget call; catch it, warn once per key, and flash the button —
   * a dead remote shouldn't look identical to a working one. `id` is captured
   * before the await so a rejection that resolves after a device switch flashes/
   * warns the right device, not the one now on screen.
   */
  async send(key: string, silent = false): Promise<void> {
    const cmd = this.cmd(key);
    const id = this.dev().entity;
    if (!cmd || !id || !this.hass || this.unavail()) return; // tick AFTER the guard
    if (!silent) this._tick(8);
    try {
      await this.hass.callService("remote", "send_command", {
        entity_id: id,
        command: cmd,
      });
    } catch (e) {
      this._flashFail(id, key, e, cmd);
    }
  }

  // Opt-in haptic tick for a discrete key press (top-level `haptics`, default
  // off). Separate from `touchpad.haptics`, which defaults to on. The touchpad ticks
  // for itself, so its adapter passes `silent`.
  private _tick(ms: number): void {
    if (this.config.haptics !== true) return;
    if (typeof navigator !== "undefined" && navigator.vibrate)
      navigator.vibrate(ms);
  }

  // Send a logical key as a long-press: `hold_secs: 1` maps to pyatv InputAction.Hold
  // (Apple TV context menu on `select`). Same resolution/guard/flash path as `send`.
  private _sendHold(key: string): void {
    const cmd = this.cmd(key);
    const id = this.dev().entity;
    if (!cmd || !id || !this.hass || this.unavail()) return;
    Promise.resolve(
      this.hass.callService("remote", "send_command", {
        entity_id: id,
        command: cmd,
        hold_secs: 1,
      }),
    ).catch((e) => this._flashFail(id, key, e, cmd));
  }

  // A rejection (bridge missing, `fibbers_bridge_error`, a dropped socket frame) is
  // warned once per key via `_flashFail` rather than swallowed, since a dead surface
  // looks the same as a working one. The controller still releases at gesture end.
  private _nativeTouch(
    mode: "press" | "hold" | "release",
    x: number,
    y: number,
  ): void {
    // The entity id, as everywhere else: `_flashFail` only flashes the device on screen.
    const id = this.dev().entity || this.dev().media_player || "atv";
    nativeTouch(this.hass, this.dev(), mode, x, y)?.catch((e) =>
      this._flashFail(id, "native_touch", e, "fibbers_bridge/atv_touch"),
    );
  }

  private _flashFail(id: string, key: string, e: unknown, cmd?: string): void {
    const warnKey = `${id}:${key}`;
    if (!this._warned.has(warnKey)) {
      this._warned.add(warnKey);
      console.warn(
        `[fibbers-remote] command "${cmd || key}" was rejected by ${id} ` +
          `(platform: ${this._platform.get(id) || "unknown"}). ${
            e && (e as Error).message ? (e as Error).message : e
          }`,
      );
    }
    // Don't flash a device we've since switched away from.
    if (id !== this.dev().entity) return;
    this._flash = key;
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => {
      this._flash = null;
    }, 500);
  }

  /**
   * Toggle power by running the device's {@link powerPlan}: an Apple TV wakes and
   * sleeps through its media_player like the iOS remote (reconnecting Home Assistant
   * first when needed); Philips goes state-driven through its media_player; a
   * per-device `power_on` / `power_off` overrides either direction; everything else
   * sends the `power` key.
   */
  async power(): Promise<void> {
    const d = this.dev();
    const id = d.entity;
    if (!id || !this.hass || this.unavail()) return;
    const steps = powerPlan(this.hass, d, this._device(), this._devices, (x) =>
      this.kindOf(x),
    );
    if (steps.length === 1 && steps[0].kind === "key") {
      await this.send("power");
      return;
    }
    this._tick(8);
    await runPowerSteps(this, steps, (e, label) =>
      this._flashFail(id, "power", e, label),
    );
  }

  // Returns the call promise so callers can react to a rejection (a stuck optimistic
  // value on volume_set, mostly). Fire-and-forget callers use `_mpDo`.
  private _mpService(
    service: string,
    data?: Record<string, unknown>,
  ): Promise<void> {
    const mp = this.mp();
    if (!mp || !this.hass) return Promise.resolve();
    return Promise.resolve(
      this.hass.callService("media_player", service, {
        entity_id: mp.entity_id,
        ...data,
      }),
    );
  }

  /** Fire-and-forget media_player call; swallow the rejection so it isn't unhandled. */
  mpDo(service: string, data?: Record<string, unknown>): void {
    this._mpService(service, data).catch(() => {});
  }

  /**
   * Long-press repeat, bounded: ~3/s (not 7/s), capped, and stopped on release /
   * cancel / lost capture / the tab hiding (handled in connectedCallback).
   */
  hold(fn: () => void): void {
    if (this.unavail()) return;
    this.release();
    fn();
    let count = 0;
    this._repeat = setInterval(() => {
      count += 1;
      if (count > 40) {
        this.release(); // hard cap ~12s
        return;
      }
      fn();
    }, 300);
  }

  /** Stop a running long-press repeat. */
  release(): void {
    if (this._repeat != null) clearInterval(this._repeat);
    this._repeat = null;
  }

  // --- controls panel (value mapping) --------------------------------

  /** A control slider's controller by entity (light/number), or undefined. */
  ctlSlider(entity: string): SlideBar | undefined {
    return this._ctlSliders.get(entity);
  }

  /** The switch of a control. It calls the `toggle` of the entity's own domain. */
  ctlSwitch(entity: string, name: string): Toggle {
    const domain = entity.split(".")[0];
    let toggles = this._switches.get(domain);
    if (!toggles) {
      toggles = entityToggles(this, { domain });
      this._switches.set(domain, toggles);
    }
    return toggles(entity, name);
  }

  /** True when a control select's chip drawer is open. */
  ctlOpen(entity: string): boolean {
    return !!this._ctlOpen.get(entity);
  }

  /** Flip a control select's chip drawer open/closed and re-render. */
  ctlToggle(entity: string): void {
    this._ctlOpen.set(entity, !this._ctlOpen.get(entity));
    this.requestUpdate();
  }

  // The raw write for a control slider: light → brightness (turn_off at 0),
  // number → set_value.
  private _ctlSvc(entity: string, v: number): Promise<unknown> {
    if (!this.hass) return Promise.resolve();
    const dom = entity.split(".")[0];
    return dom === "light"
      ? setLightBrightness(this.hass, entity, v)
      : Promise.resolve(
          this.hass.callService(dom, "set_value", {
            entity_id: entity,
            value: v,
          }),
        );
  }

  /**
   * Fire-and-forget service for a select, a button or a scene;
   * swallow the rejection so it isn't unhandled.
   */
  ctlDo(domain: string, service: string, data?: Record<string, unknown>): void {
    if (!this.hass) return;
    Promise.resolve(this.hass.callService(domain, service, data)).catch(
      () => {},
    );
  }

  private _onKey = (e: KeyboardEvent): void => {
    if (this.config.keyboard === false) return;
    remoteKey(this, e);
  };

  // One device panel's controls (state · d-pad · nav · transport · volume · channel),
  // rendered against `host` — the element itself for the current device, or a read-only
  // peek host for the neighbour that slides in during a swipe.
  private _panel(host: RemoteHost): TemplateResult {
    const hl = this.hass;
    const volume = renderVolRow(host, hl);
    const channel = renderChannelRow(host);
    return html`${renderStatus(host, hl, showsHero(host))}
    ${renderDpad(host, hl)} ${renderNav(host, hl)} ${renderTransport(host)}
    ${
      volume || channel
        ? html`<div class="levels">${volume}${channel}</div>`
        : nothing
    }`;
  }

  /** Draw the card: optional switcher, state, d-pad, transport, volume and channel, then the apps. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const multi = this._devices.length > 1;
    const sources = renderSources(this, hl);
    const controls = renderControls(this, hl);
    const two = !!(sources || controls);

    // The track always holds the current panel first (stable DOM, so its interactive
    // state survives a re-render), then — mid-slide — the staged neighbour. A previous
    // neighbour is placed visually before the current panel with flex `order`, not by
    // reordering the DOM, so the current panel is never torn down and rebuilt.
    const peek = this._slidePeek;
    const before = peek != null && peek < this._sel;
    const current = html`<div
      class="slidepanel"
      role=${multi ? "tabpanel" : nothing}
      id=${multi ? "fibpanel" : nothing}
      aria-labelledby=${multi ? `fibtab-${this._sel}` : nothing}
    >
      ${this._panel(this)}
    </div>`;
    const neighbour =
      peek != null
        ? html`<div
            class=${cx("slidepanel", "peek", before && "before")}
            aria-hidden="true"
          >
            ${this._panel(makePeekHost(this, peek))}
          </div>`
        : nothing;

    return html`<div
      class="card"
      data-input=${this._input || nothing}
      @keydown=${this._onKey}
    >
      <div class=${cx("layout", two && "two")}>
        <div class="remote">
          <div class="body">
            ${renderSwitcher(this, hl)}
            <div
              class="deck"
              ${ref(this._slide.attach)}
              @pointerdown=${multi ? this._slide.down : nothing}
              @pointermove=${multi ? this._slide.move : nothing}
              @pointerup=${multi ? this._slide.up : nothing}
              @pointercancel=${multi ? this._slide.cancel : nothing}
              @lostpointercapture=${multi ? this._slide.lost : nothing}
            >
              <div class="track" ${ref(this._slide.attachTrack)}>
                ${current}${neighbour}
              </div>
            </div>
          </div>
        </div>
        ${
          two
            ? html`<div class="panel">
                ${sources}
                ${controls ? html`<div class="remote">${controls}</div>` : ""}
              </div>`
            : ""
        }
      </div>
      <span class="sr" role="status" aria-live="polite" aria-atomic="true"
        >${this._announce}</span
      >
    </div>`;
  }

  private _needsDpad(): boolean {
    // A device with a remote entity gets a d-pad; speaker-only devices don't.
    return !!(this._devices && this._devices.some((d) => d.entity));
  }

  /** Masonry height hint — wheel + transport + volume ≈ 4 rows. */
  getCardSize(): number {
    return 4;
  }

  /** Grid-view sizing: wide for a d-pad, narrower for a speaker-only remote. */
  getGridOptions(): {
    columns: number;
    rows: string;
    min_columns: number;
  } {
    return this._needsDpad()
      ? { columns: 12, rows: "auto", min_columns: 6 }
      : { columns: 6, rows: "auto", min_columns: 4 };
  }
}
