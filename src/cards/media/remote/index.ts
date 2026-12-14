/* ================================================================== *
 * fibbers-remote — a real TV/speaker remote over `remote.send_command`, with the
 * correct command names per platform (derived from the entity's integration:
 * apple_tv → pyatv lowercase, philips_js → Cursor…/Standby, Android TV → DPAD_…);
 * `device:` overrides the guess, `commands:` overrides per key. Point `media_player:`
 * at the player for now-playing, source chips and a volume slider.
 *
 * Flat, Fibbers-native design: card2 surfaces, 1px lines, 14px radii, accent green
 * only where something is live. The d-pad is one SVG donut with four true annular
 * sectors (no clip-path corner-clipping); below it the controls sit in separate,
 * well-spaced groups — navigation (back/home/menu), media transport (prev/play/next),
 * then volume — so nav never reads as "part of" transport. Volume is a real slider
 * when the player reports a level, else a slider-shaped scrub strip (drag to change).
 * An optional per-device `controls:` list surfaces extra entities the remote can't
 * infer — a picture-style select → chips, a light/number → slider, a switch → toggle.
 * One card holds several `devices:` behind a segmented tablist; a legacy top-level
 * `entity:`/`media_player:` normalises to a single-device, switcher-less card.
 * ================================================================== */
import { entityPosition } from "@shared/time";
import {
  LitElement,
  html,
  unsafeCSS,
  nothing,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { formEditor } from "@core/editor";
import { customElement, property, state } from "lit/decorators.js";
import { ref } from "lit/directives/ref.js";

import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { setupSlider, type SliderController } from "@shared/ui";
import {
  pickEntity,
  pctFromX,
  isUnavail,
  store,
  capturePointer,
  moreInfo,
} from "@shared/util";
import { runAction, setLightBrightness } from "@shared/actions";
import { card, cx } from "@shared/variants";
import { SlideController, type SlideHost } from "@shared/slide-controller";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardEditor,
} from "@/types/home-assistant";
// Real component CSS (SVG donut sectors, container queries, hover chains) — genuinely
// CSS-shaped styling utilities can't express. Vite inlines it; one-file bundle unchanged.
import remoteCss from "./remote.css?inline";
import "@shared/icon";
import { GONE_STATES, MF_SEEK, MF_PLAY, MF_PAUSE } from "./const";
import {
  deviceKind,
  cmdFor,
  deviceUnavail,
  mpSupports,
  powerPlan,
  volumeEntityId,
  volumeDelegated,
} from "./device";
import { ctlBounds, ctlRawValue, ctlSnap, ctlValFromX } from "./ctl-math";
import { resolveTouchpadOptions } from "./touchpad-math";
import { TouchpadController, type PlaybackInfo } from "./touchpad-controller";
import { RailSwipe } from "./rail-swipe";

import {
  validateRemoteConfig,
  sliderControlEntities,
  persistKey,
  type RemoteControl,
  type RemoteDevice,
  type RemoteConfig,
} from "./config";
import type { RemoteHost } from "./host";
import { renderSwitcher, renderHeader } from "./components/header";
import { renderDpad, showsHero } from "./components/dpad";
import { renderNowPlaying } from "./components/now-playing";
import { renderNav, renderTransport } from "./components/transport";
import { renderVolRow, renderChannelRow } from "./components/volume";
import { renderSources, renderControls } from "./components/panel";
import { makePeekHost } from "./peek-host";

const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: "remote" } } },
  { name: "media_player", selector: { entity: { domain: "media_player" } } },
  { name: "volume_entity", selector: { entity: { domain: "media_player" } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "device",
    selector: {
      select: { options: ["appletv", "philips", "androidtv", "generic"] },
    },
  },
  {
    name: "dpad",
    selector: {
      select: { options: ["touchpad", "buttons", "swipe", "both", "grid"] },
    },
  },
  {
    type: "expandable",
    name: "",
    title: "More devices, sources and controls (YAML)",
    schema: [
      { name: "devices", selector: { object: {} } },
      { name: "sources", selector: { object: {} } },
      { name: "favourites", selector: { object: {} } },
      { name: "controls", selector: { object: {} } },
      { name: "commands", selector: { object: {} } },
      { name: "touchpad", selector: { object: {} } },
      { name: "power_on", selector: { object: {} } },
      { name: "power_off", selector: { object: {} } },
    ],
  },
  { name: "remember", selector: { boolean: {} } },
  {
    name: "auto_select",
    selector: { select: { options: ["playing"], custom_value: true } },
  },
  { name: "keyboard", selector: { boolean: {} } },
  { name: "haptics", selector: { boolean: {} } },
];

// Config shapes live in ./config alongside the pure validator; re-export so the
// module's public type surface is unchanged after the split.
export type { RemoteControl, RemoteDevice, RemoteConfig };

/**
 * fibbers-remote — a TV/speaker remote over `remote.send_command` with per-platform
 * command names derived from the entity's integration; holds several `devices:` and
 * switches between them with a segmented tablist.
 */
@customElement("fibbers-remote")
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

  private _tried = new Set<string>();

  private _warned = new Set<string>();

  private _restored = false;

  private _autoDone = false;

  private _vol?: SliderController;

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

  private _ctlSliders = new Map<string, SliderController>();

  private _sw: { x: number; y: number } | null = null;

  private _scrub: { lastX: number; moved: boolean } | null = null;

  private _scrubLock = false;

  private _scrubLockT?: ReturnType<typeof setTimeout>;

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

    this.config = config;
    this._devices = devices;
    // Per-entity platform resolution and warn-once sets — keyed so device B never
    // inherits device A's resolved command family.
    this._platform = this._platform || new Map();
    this._tried = this._tried || new Set();
    this._warned = this._warned || new Set();
    this._resetTransient();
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

    // Construct the volume control once and reuse it — a fresh SliderHold per
    // setConfig (HA calls it per editor keystroke) would stack controllers on the
    // element. A rejected volume_set releases the optimistic hold automatically.
    if (!this._vol)
      this._vol = setupSlider({
        host: this,
        read: (e) =>
          Math.round(pctFromX(e.clientX, e.currentTarget as Element)),
        base: () => this.volPct(),
        commit: (v) =>
          this._volService("volume_set", { volume_level: v / 100 }),
        hold: { tolerance: 2 },
      });
    else this._vol.hold.clear();

    // Construct the touchpad controller once (same reason as the volume control).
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
        playback: () => this._playbackInfo(),
        nativeTouchReady: () => this._nativeTouchReady(),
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

    // Controls panel: per-select drawer state + per-slider (light/number) hold + drag
    // gesture. Reuse existing controllers by entity so HA's per-keystroke setConfig
    // can't stack a fresh SliderHold on the host; drop controllers for entities that
    // are no longer configured.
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
      s.dispose();
      if (this.removeController) this.removeController(s.hold);
      this._ctlSliders.delete(entity);
    }
  }

  // A per-entity slider control (hold + drag gesture + debounced write) for a
  // light/number control. Kept in _ctlSliders, keyed by entity.
  private _makeCtlSlider(entity: string): SliderController {
    return setupSlider({
      host: this,
      guard: () => isUnavail(this.hass && this.hass.states[entity]),
      read: (e) =>
        ctlValFromX(this.hass, entity, e.clientX, e.currentTarget as Element),
      base: () => {
        const s = this._ctlSliders.get(entity);
        return s ? this.ctlValue(entity, s) : ctlRawValue(this.hass, entity);
      },
      clampValue: (v) => ctlSnap(this.hass, entity, v),
      commit: (v) => this._ctlSvc(entity, v),
      hold: { tolerance: 1, timeout: 2000 },
    });
  }

  private _resetTransient(): void {
    this._srcOpen = false;
    this._flash = null;
    this._sw = null; // an in-flight swipe must not carry across a device switch
    // A pending debounced volume write resolves _mp() at fire time — cancel it, and
    // abort any in-flight drag, so a value meant for device A can't land on B.
    if (this._vol) {
      this._vol.drag.abort();
      this._vol.dispose();
    }
    // Drop any in-flight scrub gesture + its throttle timer / hold-repeat.
    this._scrub = null;
    this._scrubLock = false;
    clearTimeout(this._scrubLockT);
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

  /** Tear down the repeat timer, flash timer, pending volume write and listeners. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.release(); // a held button must not keep firing after unmount
    clearTimeout(this._flashTimer);
    clearTimeout(this._scrubLockT);
    clearInterval(this._clock);
    this._clock = undefined;
    if (this._vol) this._vol.dispose();
    if (this._ctlSliders)
      for (const s of this._ctlSliders.values()) s.dispose();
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

  // Resolve the current device's integration once, so the default command family is
  // right without the user picking. Unknown platform → generic (needs `commands:`).
  private async _resolvePlatform(): Promise<void> {
    const d = this.dev();
    if (!d || !d.entity) return;
    const id = d.entity;
    if (this._tried.has(id) || !this.hass) return;
    this._tried.add(id);
    // hass.entities (the registry display entries) already carries the platform;
    // only ask the WS registry when an older frontend doesn't expose it.
    const known = (
      this.hass as unknown as {
        entities?: Record<string, { platform?: string }>;
      }
    ).entities?.[id]?.platform;
    if (known) {
      this._platform.set(id, known);
      this.requestUpdate();
      return;
    }
    if (!this.hass.callWS) return;
    try {
      const reg = await this.hass.callWS<{ platform?: string }>({
        type: "config/entity_registry/get",
        entity_id: id,
      });
      if (reg && reg.platform) {
        this._platform.set(id, reg.platform);
        this.requestUpdate();
      }
    } catch (_) {
      /* left unresolved → generic */
    }
  }

  // --- host contract (getters over @state/private fields) -------------

  /** The configured device list (read-only view for the switcher/header). */
  get devices(): RemoteDevice[] {
    return this._devices;
  }

  /** The selected device index. */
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

  /** The volume slider controller — constructed once in setConfig, before render. */
  get vol(): SliderController {
    return this._vol!;
  }

  /** The touchpad gesture controller — constructed once in setConfig, before render. */
  get touchpad(): TouchpadController {
    return this._touchpad!;
  }

  /** The rail's slide-to-switch controller — constructed once in setConfig, before render. */
  get rail(): RailSwipe {
    return this._railSwipe;
  }

  /** Toggle the source-chip overflow drawer. */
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
    if (this._vol) this._vol.hold.clear();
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

  /** The current device's media_player entity, or null. */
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

  /** True when the current device's primary entity is unavailable. */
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

  // Opt-in haptic tick for a discrete key press. Off by default (top-level
  // `haptics: false`) so an unmodified 1.2.0 config vibrates on nothing; separate
  // from `touchpad.haptics`, which keeps its own `true` default. The touchpad ticks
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

  // Live playback for the touchpad scrub gesture: null only when the device has no
  // media_player at all. `seekable` requires the SEEK bit AND a usable position/
  // duration (drift-corrected while playing); unseekable players (Netflix reports
  // no timeline to pyatv) still report their state so the controller can choose
  // the press-scrub transport.
  private _playbackInfo(): PlaybackInfo | null {
    const mp = this.mp();
    if (!mp) return null;
    const a = mp.attributes;
    const lp = mpSupports(mp, MF_SEEK) ? entityPosition(mp) : null;
    // The foreground app's bundle id — the only reliable "is an app open?" signal for
    // Netflix-class apps, which report `idle` (no timeline) even while paused. "" on
    // the tvOS home screen; the scrub gate uses it to pick native touch over nav.
    const appId = typeof a.app_id === "string" ? a.app_id : "";
    return lp
      ? { state: mp.state, appId, seekable: true, pos: lp.pos, dur: lp.dur }
      : { state: mp.state, appId, seekable: false, pos: NaN, dur: NaN };
  }

  // True when the Fibbers Bridge backend can stream a native touch for this device:
  // the touchpad option is on, the socket + ws command exist, and the media_player
  // resolves to a device_id. Guarded end-to-end so the card degrades silently to the
  // seek-scrub / inert fallback whenever the bridge isn't installed.
  private _nativeTouchReady(): boolean {
    if (!this.hass) return false;
    if (!resolveTouchpadOptions(this.dev().touchpad).native_touch) return false;
    const hasCmd = !!this.hass.services?.fibbers_bridge?.atv_touch;
    const hasSocket =
      typeof this.hass.connection?.sendMessagePromise === "function";
    return hasCmd && hasSocket && !!this._nativeTouchDeviceId();
  }

  // The Apple TV device_id backing the current media_player, from the entity
  // registry (`hass.entities` — not in the custom-card-helpers type; cast to reach it).
  private _nativeTouchDeviceId(): string | undefined {
    const mp = this.dev().media_player;
    if (!mp || !this.hass) return undefined;
    const reg = (
      this.hass as unknown as {
        entities?: Record<string, { device_id?: string } | undefined>;
      }
    ).entities;
    return reg?.[mp]?.device_id;
  }

  // Fire-and-forget one native touch phase to the Apple TV surface (0–1000 coords)
  // over the bridge's websocket. A rejection (bridge missing, `fibbers_bridge_error`,
  // a dropped socket frame) is warned once per key via `_flashFail` rather than
  // swallowed — a silently-dead surface is indistinguishable from a working one, which
  // hid the whole 0.1.0 bridge breakage. The controller still releases cleanly at
  // gesture end regardless.
  private _nativeTouch(
    mode: "press" | "hold" | "release",
    x: number,
    y: number,
  ): void {
    const deviceId = this._nativeTouchDeviceId();
    // The entity id, as everywhere else: `_flashFail` only flashes the device on screen.
    const id = this.dev().entity || this.dev().media_player || "atv";
    if (!deviceId || !this.hass) return;
    this.hass.connection
      .sendMessagePromise({
        type: "fibbers_bridge/atv_touch",
        device_id: deviceId,
        x,
        y,
        mode,
      })
      .catch((e) =>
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
    let label = "power";
    try {
      // Sequential on purpose: a wake must reconnect before it can turn_on.
      for (const s of steps) {
        if (s.kind === "call") {
          label = `${s.domain}.${s.service}`;
          // eslint-disable-next-line no-await-in-loop -- each step depends on the last
          await this.hass.callService(s.domain, s.service, {
            entity_id: s.entity,
          });
        } else if (s.kind === "wait_on") {
          label = `${s.entity} reconnect`;
          // eslint-disable-next-line no-await-in-loop -- see above
          await this._waitForOn(s.entity, s.timeoutMs);
        } else if (s.kind === "action") {
          label = "power action";
          runAction(s.action, this.hass, this);
        }
      }
    } catch (e) {
      this._flashFail(id, "power", e, label);
    }
  }

  // Resolve once `entity` reports `on` (Home Assistant reconnected to the Apple TV),
  // reject after `timeoutMs`. hass pushes land on this.hass, so a short poll is enough.
  private _waitForOn(entity: string, timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    return new Promise((resolve, reject) => {
      const check = (): void => {
        if (this.hass?.states[entity]?.state === "on") resolve();
        else if (Date.now() >= deadline)
          reject(new Error(`${entity} did not reconnect`));
        else setTimeout(check, 250);
      };
      check();
    });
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
  ctlSlider(entity: string): SliderController | undefined {
    return this._ctlSliders.get(entity);
  }

  /**
   * Display value for a control slider with the snap-back hold applied (same
   * treatment as the volume/number sliders); retunes the hold's tolerance in place.
   */
  ctlValue(entity: string, s: SliderController): number {
    const { min, max, step } = ctlBounds(this.hass, entity);
    // eslint-disable-next-line no-param-reassign -- retune the per-entity hold's tolerance in place
    s.hold.tolerance = Math.max(step / 2, (max - min) / 1000);
    return s.value(
      ctlRawValue(this.hass, entity),
      isUnavail(this.hass && this.hass.states[entity]),
    );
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
  // number → set_value. The slider control arms/clears the hold around it.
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
   * Fire-and-forget service for the non-slider controls (select/toggle/button);
   * swallow the rejection so it isn't unhandled.
   */
  ctlDo(domain: string, service: string, data?: Record<string, unknown>): void {
    if (!this.hass) return;
    Promise.resolve(this.hass.callService(domain, service, data)).catch(
      () => {},
    );
  }

  /** The displayed volume % (drag/hold applied) — also the relative-drag base. */
  volPct(): number {
    const mp = this.volMp();
    const gone = !mp || GONE_STATES.includes(mp.state);
    const raw =
      mp && mp.attributes.volume_level != null
        ? Math.round(Number(mp.attributes.volume_level) * 100)
        : 0;
    return this._vol ? this._vol.value(raw, gone) : raw;
  }

  // D-pad swipe surface (swipe/both modes): tap → ok, flick → the dominant
  // direction. Pre-bound bundle so the dpad view can wire stable listeners.
  readonly swipe = {
    start: (e: PointerEvent): void => {
      capturePointer(e.currentTarget as Element, e.pointerId);
      this._sw = { x: e.clientX, y: e.clientY };
    },
    end: (e: PointerEvent): void => {
      const s = this._sw;
      this._sw = null;
      if (!s) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Math.hypot(dx, dy) < 24) {
        this.send("ok"); // tap
        return;
      }
      let dir: string;
      if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? "right" : "left";
      else dir = dy > 0 ? "down" : "up";
      this.send(dir);
    },
    cancel: (): void => {
      this._sw = null;
    },
  };

  // Volume scrub strip (a device with no `volume_level`): one step per ~STEP_PX of
  // horizontal drag past the slop, throttled 120ms; the throttle is shared with the
  // end-button keyboard path. `step` recomputes the route each call — both directions
  // gate on the presence of the `volume_up` command (remote), else media_player step.
  // Pre-bound bundle so the volume view wires stable listeners.
  readonly scrub = {
    step: (dir: number): void => {
      if (this.unavail()) return;
      const key = dir > 0 ? "volume_up" : "volume_down";
      // A delegated volume never routes through the device's own remote — the Apple
      // TV accepts pyatv volume_up and changes nothing, because the sound leaves the TV.
      if (!this.volDelegated() && this.cmd("volume_up")) this.send(key);
      else this.volDo(key);
    },
    stepThrottled: (dir: number): void => {
      if (this._scrubLock) return;
      this.scrub.step(dir);
      this._scrubLock = true;
      clearTimeout(this._scrubLockT);
      this._scrubLockT = setTimeout(() => {
        this._scrubLock = false;
      }, 120);
    },
    down: (e: PointerEvent): void => {
      if (this.unavail()) return;
      capturePointer(e.currentTarget as Element, e.pointerId);
      this._scrub = { lastX: e.clientX, moved: false };
      this.requestUpdate(); // reflect the .dragging grip state
    },
    move: (e: PointerEvent): void => {
      const s = this._scrub;
      if (!s) return;
      const SLOP = 4;
      const STEP_PX = 22;
      if (!s.moved && Math.abs(e.clientX - s.lastX) < SLOP) return;
      s.moved = true;
      if (Math.abs(e.clientX - s.lastX) >= STEP_PX && !this._scrubLock) {
        this.scrub.stepThrottled(e.clientX > s.lastX ? 1 : -1);
        s.lastX = e.clientX;
      }
    },
    up: (): void => {
      this._scrub = null;
      this.requestUpdate(); // clear the .dragging grip state
    },
    active: (): boolean => !!this._scrub,
  };

  // Keyboard control, scoped to when the card has focus (the WCAG 2.1.4 conformance
  // route, and what stops the card stealing keys from the dashboard). `defaultPrevented`
  // first: dpadKey and switcherKey both preventDefault, so their arrow handling wins and
  // this never double-fires. preventDefault only on keys actually handled, or Tab /
  // find-in-page / HA's own shortcuts break.
  private _onKey = (e: KeyboardEvent): void => {
    if (this.config.keyboard === false) return;
    if (e.defaultPrevented) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.composedPath()[0] as HTMLElement | undefined;
    if (
      t?.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(t?.tagName ?? "")
    )
      return;

    switch (e.key) {
      case "ArrowUp":
      case "ArrowDown":
      case "ArrowLeft":
      case "ArrowRight":
        this.send(e.key.slice(5).toLowerCase());
        break;
      case "Enter":
        this.send("ok");
        break;
      case "Escape":
      case "Backspace":
        this.send("back");
        break;
      case " ":
        this._playPause();
        break;
      case "+":
      case "=":
        this._volStep(1);
        break;
      case "-":
      case "_":
        this._volStep(-1);
        break;
      case "m":
      case "M":
        this._muteToggle();
        break;
      case "[":
        this.slideSelect(Math.max(0, this._sel - 1));
        break;
      case "]":
        this.slideSelect(Math.min(this._devices.length - 1, this._sel + 1));
        break;
      default:
        return; // unhandled: let it bubble to HA's own shortcuts
    }
    e.preventDefault();
    e.stopPropagation();
  };

  // Mirrors components/transport.ts — prefer the media_player when it advertises
  // PLAY or PAUSE, else the remote command.
  private _playPause(): void {
    const mp = this.mp();
    if (mp && (mpSupports(mp, MF_PLAY) || mpSupports(mp, MF_PAUSE)))
      this.mpDo("media_play_pause");
    else this.send("play");
  }

  // Mirrors components/volume.ts — a real level steps by 5, else the scrub route
  // (which already respects §A's delegation).
  private _volStep(dir: number): void {
    const mp = this.volMp();
    if (mp && mp.attributes.volume_level != null) {
      const next = Math.min(
        100,
        Math.max(0, Math.round(this.volPct()) + dir * 5),
      );
      this._volService("volume_set", { volume_level: next / 100 }).catch(
        () => {},
      );
    } else this.scrub.stepThrottled(dir);
  }

  // Mirrors renderVolRow's muteClick, including the delegation gate.
  private _muteToggle(): void {
    if (!this.volDelegated() && this.cmd("volume_mute")) {
      this.send("volume_mute");
      return;
    }
    const mp = this.volMp();
    this.volDo("volume_mute", {
      is_volume_muted: !(mp && mp.attributes.is_volume_muted),
    });
  }

  // One device panel's controls (header · d-pad · nav · transport · volume · channel),
  // rendered against `host` — the element itself for the current device, or a read-only
  // peek host for the neighbour that slides in during a swipe.
  private _panel(host: RemoteHost): TemplateResult {
    const hl = this.hass;
    return html`${renderHeader(host, hl)}
    ${renderNowPlaying(host, hl, showsHero(host))} ${renderDpad(host, hl)}
    ${renderNav(host, hl)} ${renderTransport(host)} ${renderVolRow(host, hl)}
    ${renderChannelRow(host)}`;
  }

  /** Draw the card: optional switcher, header, d-pad, transport, volume, channel and sources. */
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
      class=${cx("card", card(), this.unavail() && "opacity-50")}
      data-input=${this._input || nothing}
      @keydown=${this._onKey}
    >
      <div
        class=${cx("layout", two && "two", two && sources && controls && "has-both")}
      >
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
        ${two ? html`<div class="panel">${sources}${controls}</div>` : ""}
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
