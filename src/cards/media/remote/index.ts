/* The remote of a television or an Apple TV: a touch pad or arrows, the volume and the apps.
 *
 *   type: custom:fibbers-remote
 *   devices:
 *     - { name: Apple TV, entity: remote.apple_tv, media_player: media_player.apple_tv,
 *         volume_entity: media_player.television, sources: auto }
 *     - { name: Television, entity: remote.television, media_player: media_player.television }
 *   shortcuts:                              # as the buttons of fibbers-buttons, in a window
 *     - { name: Film light, entity: scene.films } */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { registerCard } from "@core/register";
import { button } from "@/foundation/button";
import { type Glyph, glyph } from "@/foundation/glyph";
import { noAnswer } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { cx } from "@/foundation/variants";
import type { ButtonConfig } from "@cards/home/buttons";
import { HomeCard } from "@cards/home/home-card";
import { t } from "@shared/i18n";
import { entityPosition, fmtTime } from "@shared/time";
import { capital, pickEntity, store } from "@shared/util";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { supports, whatPlays } from "../player-state";
import { Repeat } from "../repeat";
import { Volume } from "../volume";
import {
  EDITOR_SCHEMA,
  persistKey,
  type RemoteConfig,
  type RemoteDevice,
  remoteProblem,
} from "./config";
import { openApps } from "./apps-window";
import {
  type App,
  appsOf,
  cmdFor,
  deviceKind,
  deviceUnavail,
  isDeviceOn,
  playbackInfo,
  powerPlan,
  volumeDelegated,
  volumeEntityId,
} from "./device";
import { openKeyboard } from "./keyboard-window";
import { PAD, remoteKey } from "./keys";
import { nativeTouch, nativeTouchReady } from "./native-touch";
import { arrows, padStyles, touchPad, wake } from "./pad";
import { runPowerSteps } from "./power";
import { openShortcuts } from "./shortcuts-window";
import { TouchpadController } from "./touchpad-controller";
import { resolveTouchpadOptions } from "./touchpad-math";

const WAKE_MS = 15_000;
const APPS = 3; // and a button for the rest

@registerCard(
  "fibbers-remote",
  "Fibbers Remote",
  "The remote of a television or an Apple TV: a touch pad or arrows, the volume and the apps.",
  { docs: "cards-home-remote" },
)
export class FibbersRemote extends HomeCard<RemoteConfig> {
  static styles = [...HomeCard.styles, padStyles];

  @state() private _index = 0;

  private _devices: RemoteDevice[] = [];

  /** `auto_select` works once, and never over what was chosen before. */
  private _settled = false;

  private _repeat = new Repeat(this);

  private _volume = new Volume(
    this,
    () => volumeEntityId(this._device),
    // The sound of another player doesn't listen to this remote.
    (key) =>
      this._can(key) && !volumeDelegated(this._device)
        ? () => this.send(key)
        : undefined,
  );

  private _pad = new TouchpadController({
    addController: (c) => this.addController(c),
    removeController: (c) => this.removeController(c),
    updateComplete: this.updateComplete,
    requestUpdate: () => this.requestUpdate(),
    send: (key) => this._command(key),
    sendHold: (key) => this._command(key, { hold_secs: 1 }),
    holdRepeat: (run) => {
      run();
      this._repeat.start(run, 300);
    },
    holdRelease: () => this._repeat.stop(),
    mediaDo: (service, data) => this._playerDo(service, data),
    playback: () => playbackInfo(this._player ?? null),
    nativeTouchReady: () => nativeTouchReady(this.hass, this._device),
    nativeTouch: (mode, x, y) => {
      nativeTouch(this.hass, this._device, mode, x, y)?.catch(this._failed());
    },
    unavail: () => deviceUnavail(this.hass, this._device),
    moved: (seconds) =>
      t(this.hass, seconds < 0 ? "remote.back_by" : "remote.ahead_by", {
        time: fmtTime(Math.abs(seconds)),
      }),
    opts: () => resolveTouchpadOptions(this._device.touchpad),
    debug: () => !!this.config.debug,
  });

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    others: string[],
  ): RemoteConfig {
    return {
      type: "custom:fibbers-remote",
      entity: pickEntity("remote", entities, others, "remote.example"),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  protected problem(config: RemoteConfig): string | undefined {
    return remoteProblem(config);
  }

  setConfig(config: RemoteConfig): void {
    super.setConfig(config);
    this._leave();
    this._devices = config.devices?.length ? config.devices : [config];
    const saved =
      config.remember === false
        ? null
        : store.get<number | null>(persistKey(this._devices), null);
    const known = Number.isInteger(saved) && !!this._devices[saved!];
    this._index = known ? saved! : 0;
    this._settled = known || config.auto_select !== "playing";
  }

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this._leave);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("visibilitychange", this._leave);
    this._leave();
  }

  /** Until when the focus may go on from "Turn on", which goes away, to what comes instead. */
  private _wakes = 0;

  protected updated(): void {
    if (!this._wakes || !this._works) return;
    const late = Date.now() > this._wakes;
    this._wakes = 0;
    // Somebody who is busy elsewhere by now keeps the focus there.
    if (late || document.activeElement !== document.body) return;
    this.renderRoot
      .querySelector<HTMLElement>(".touch, .way")
      ?.focus({ preventScroll: true });
  }

  /** The pad is there; when it goes, the finger on it lets go too. */
  private _padded = false;

  protected willUpdate(): void {
    const { hass } = this;
    const padded = this._works && this._touches;
    if (this._padded && !padded) this._pad.abort();
    this._padded = padded;
    if (this._settled || !hass) return;
    this._settled = true;
    const playing = this._devices.findIndex(
      (d) => hass.states[d.media_player ?? ""]?.state === "playing",
    );
    if (playing > 0) this._index = playing;
  }

  /** Whatever a finger was doing stops: another device, another page. */
  private _leave = (): void => {
    this._repeat.stop();
    this._pad.abort();
    this._volume.leave();
    this._wakes = 0;
  };

  protected watched(): string[] {
    const { entity, media_player: player } = this._device;
    return [
      entity,
      player,
      volumeEntityId(this._device),
      this._keyboardSensor(),
    ].filter((id): id is string => !!id);
  }

  // --- the device ----------------------------------------------------------------------

  private get _device(): RemoteDevice {
    return this._devices[this._index] ?? {};
  }

  private get _player(): HassEntity | undefined {
    return this.hass?.states[this._device.media_player ?? ""];
  }

  private _kind(device = this._device): string {
    const platform = this.hass?.entities?.[device.entity ?? ""]?.platform;
    return deviceKind(
      device,
      new Map(platform ? [[device.entity!, platform]] : []),
    );
  }

  private get _works(): boolean {
    return (
      isDeviceOn(this.hass, this._device) &&
      !deviceUnavail(this.hass, this._device)
    );
  }

  /** A touch pad, or arrows. */
  private get _touches(): boolean {
    const { dpad } = this._device;
    return dpad ? dpad === "touchpad" : this._kind() === "appletv";
  }

  private _name({ name, entity = "" } = this._device): string {
    return (
      name ?? this.hass?.states[entity]?.attributes.friendly_name ?? entity
    );
  }

  private _can = (key: string): boolean =>
    !!cmdFor(this._device, this._kind(), key);

  private _choose(index: number): void {
    if (index === this._index) return;
    this._leave();
    this._index = index;
    if (this.config.remember !== false)
      store.set(persistKey(this._devices), index);
  }

  /** The sensor that is on while the Apple TV wants a text. */
  private _keyboardSensor(): string | undefined {
    const all = this.hass?.entities ?? {};
    const device = all[this._device.entity ?? ""]?.device_id;
    if (!this._device.typing || !device || this._kind() !== "appletv")
      return undefined;
    return Object.keys(all).find(
      (id) =>
        all[id].device_id === device &&
        all[id].translation_key === "keyboard_focused",
    );
  }

  // --- what it does ----------------------------------------------------------------------

  // A remote that does nothing looks like one that works, so a refusal is said.
  // The answer can come when another device is chosen already.
  private _failed(): () => void {
    const name = this._name();
    return () => noAnswer(this.hass, name);
  }

  private _command(key: string, more: object = {}): Promise<void> {
    const command = cmdFor(this._device, this._kind(), key);
    const { hass } = this;
    if (!hass || !command || deviceUnavail(hass, this._device))
      return Promise.resolve();
    return Promise.resolve(
      hass.callService("remote", "send_command", {
        entity_id: this._device.entity,
        command,
        ...more,
      }),
    ).catch(this._failed());
  }

  private _tick(): void {
    if (this.config.haptics) navigator.vibrate?.(8);
  }

  send = (key: string): void => {
    if (!this._can(key)) return;
    this._tick();
    this._command(key);
  };

  private _playerDo(service: string, data: object = {}): void {
    if (!this._player) return;
    Promise.resolve(
      this.hass?.callService("media_player", service, {
        entity_id: this._player.entity_id,
        ...data,
      }),
    ).catch(this._failed());
  }

  private get _plays(): boolean {
    return supports(this._player, "PLAY", "PAUSE");
  }

  playPause = (): void => {
    if (this._plays) this._playerDo("media_play_pause");
    else this.send("play");
  };

  volumeStep = (way: 1 | -1): void => this._volume.step(way);

  mute = (): void => this._volume.mute();

  private _power = (): void => {
    const { hass } = this;
    if (!hass || deviceUnavail(hass, this._device)) return;
    const steps = powerPlan(
      hass,
      this._device,
      this._kind(),
      this._devices,
      (d) => this._kind(d),
    );
    if (steps.some((step) => step.kind === "key")) this.send("power");
    else {
      this._tick();
      runPowerSteps(this, steps, this._failed());
    }
  };

  // --- drawing -------------------------------------------------------------------------------

  private _top(on: boolean, offline: boolean): TemplateResult {
    const { hass } = this;
    const many = this._devices.length > 1;
    return html`<div class="flex gap-2">
      <div
        class="flex min-w-0 flex-1 gap-1 rounded-box bg-card p-1"
        role=${many ? "group" : nothing}
        aria-label=${many ? t(hass, "remote.devices") : nothing}
      >
        ${this._devices.map((device, i) => {
          const chosen = i === this._index;
          const look = cx(
            type.button,
            "flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-box px-1.5 text-center [overflow-wrap:anywhere]",
            chosen && many ? "bg-mint text-bg" : "text-ink",
          );
          return many
            ? html`<button
                type="button"
                class="${look} cursor-pointer"
                aria-pressed=${chosen ? "true" : "false"}
                @click=${() => this._choose(i)}
              >
                ${this._name(device)}
              </button>`
            : html`<span class=${look}>${this._name(device)}</span>`;
        })}
      </div>
      ${button(glyph("power"), this._power, {
        name: t(hass, on ? "remote.power_off" : "remote.power_on"),
        primary: !on && !offline,
        disabled: offline,
        tall: true,
        cls: "w-14 flex-none px-0",
      })}
    </div>`;
  }

  /** An id that doesn't exist, with the option it came from. */
  private _wrong(): string | undefined {
    const { hass } = this;
    const option = (["entity", "media_player", "volume_entity"] as const).find(
      (key) => this._device[key] && !hass?.states[this._device[key]],
    );
    return hass && option
      ? t(hass, "common.missing_entity", {
          entity: this._device[option]!,
          option,
        })
      : undefined;
  }

  /** What plays, or that it's off; and how long it still takes. */
  private _words(on: boolean, offline: boolean): [string, string] {
    const { hass } = this;
    const name = this._name();
    const wrong = this._wrong();
    if (wrong) return [name, wrong];
    if (offline) return [name, t(hass, "common.offline")];
    if (!on)
      return [t(hass, "remote.is_off", { name }), t(hass, "remote.turn_on")];
    const player = this._player;
    const what = whatPlays(player) || player?.attributes.media_title;
    const place = entityPosition(player);
    const left = place && Math.round((place.dur - place.pos) / 60);
    const parts = [
      player?.state === "playing" && t(hass, "media.playing"),
      player?.state === "paused" && t(hass, "media.paused"),
      left && t(hass, "media.left", { count: left }),
    ].filter((part): part is string => !!part);
    const isOn = t(hass, "remote.is_on", { name });
    if (!what) return [isOn, capital(parts.join(", "))];
    return [what, parts.length ? capital(parts.join(", ")) : isOn];
  }

  private _state(on: boolean, offline: boolean): TemplateResult {
    const { hass } = this;
    const { shortcuts } = this.config;
    const [title, second] = this._words(on, offline);
    const words = "[overflow-wrap:anywhere]";
    return html`<div class="flex min-h-[52px] items-center gap-2">
      <div class="min-w-0 flex-1 px-1">
        <b class="${type.heading} ${words} line-clamp-2 text-ink" role="status"
          >${title}</b
        >
        <span
          class="${type.small} ${words} block ${offline || this._wrong() ? "text-orange" : "text-muted"}"
          >${second}</span
        >
      </div>
      ${
        shortcuts?.length
          ? button(
              glyph("bolt"),
              () => {
                if (hass && !inEditor(this))
                  openShortcuts(hass, shortcuts, on ? this._skips() : []);
              },
              {
                name: t(hass, "remote.shortcuts"),
                cls: "h-[52px] w-14 flex-none px-0",
              },
            )
          : nothing
      }
    </div>`;
  }

  /** Previous and next: of the player, else of the remote. */
  private _skips(): ButtonConfig[] {
    const { hass } = this;
    const { entity, media_player: player } = this._device;
    const one = (
      way: "previous" | "next",
      icon: string,
    ): ButtonConfig | null => {
      const command = cmdFor(this._device, this._kind(), way);
      const can = supports(this._player, way === "next" ? "NEXT" : "PREVIOUS");
      if (!can && !command) return null;
      return {
        name: t(hass, `media.${way}`),
        icon,
        tap_action: {
          action: "perform-action",
          perform_action: can
            ? `media_player.media_${way}_track`
            : "remote.send_command",
          target: { entity_id: can ? player : entity },
          ...(can ? {} : { data: { command } }),
        },
      };
    };
    return [
      one("previous", "solar:skip-previous-bold-duotone"),
      one("next", "solar:skip-next-bold-duotone"),
    ].filter((b): b is ButtonConfig => !!b);
  }

  private _surface(on: boolean, offline: boolean): TemplateResult {
    const { hass } = this;
    const touch = this._touches;
    let inner: unknown = nothing;
    if (!on && !offline)
      inner = wake(hass, () => {
        this._wakes = Date.now() + WAKE_MS;
        this._power();
      });
    else if (on && touch) inner = touchPad(hass, this._pad);
    else if (on) inner = arrows(hass, this._can, this.send);
    return html`<div class="pad">${inner}</div>`;
  }

  private _key(shape: Glyph, words: string, run: () => void): TemplateResult {
    return button(
      html`<span
        class="grid justify-items-center gap-[3px] text-caption whitespace-nowrap"
        >${glyph(shape)} ${words}</span
      >`,
      run,
      { cls: "min-h-[60px] min-w-0 flex-1 px-0" },
    );
  }

  private _keys(): TemplateResult {
    const { hass } = this;
    const playing = this._player?.state === "playing";
    const own = cmdFor(this._device, this._kind(), "menu");
    const menu = own && own !== cmdFor(this._device, this._kind(), "back");
    const sensor = this._keyboardSensor();
    const plain = (key: "back" | "home" | "menu") =>
      this._key(key, t(hass, `remote.${key}`), () => this.send(key));
    return html`<div class="flex gap-2">
      ${this._can("back") ? plain("back") : nothing}
      ${this._can("home") ? plain("home") : nothing}
      ${menu ? plain("menu") : nothing}
      ${
        this._plays || this._can("play")
          ? this._key(
              playing ? "pause" : "play",
              capital(t(hass, playing ? "media.pause" : "media.play")),
              this.playPause,
            )
          : nothing
      }
      ${
        sensor
          ? this._key("keyboard", t(hass, "remote.keyboard"), () => {
              if (hass && !inEditor(this))
                openKeyboard(hass, { remote: this._device.entity!, sensor });
            })
          : nothing
      }
    </div>`;
  }

  private _channels(): TemplateResult | typeof nothing {
    const { hass } = this;
    if (!this._can("channel_up")) return nothing;
    const step = (key: "channel_up" | "channel_down"): TemplateResult =>
      this._repeat.held(
        () => this.send(key),
        (tap) =>
          button(glyph(key === "channel_up" ? "plus" : "minus"), tap, {
            name: t(hass, `remote.${key}`),
            cls: "h-[52px] w-[60px] flex-none px-0",
          }),
      );
    return html`<div
      class="flex gap-2"
      role="group"
      aria-label=${t(hass, "remote.channel")}
    >
      ${step("channel_down")}
      <span
        class="${type.small} flex flex-1 items-center justify-center rounded-box bg-card font-semibold text-ink"
        aria-hidden="true"
        >${t(hass, "remote.channel")}</span
      >
      ${step("channel_up")}
    </div>`;
  }

  private _apps(): TemplateResult | typeof nothing {
    const { hass } = this;
    const player = this._player;
    const { all, first } = appsOf(this._device, player ?? null);
    if (!all.length || !supports(player, "SELECT_SOURCE")) return nothing;
    const shown = first.slice(0, all.length > APPS + 1 ? APPS : APPS + 1);
    const look = "min-h-[52px] min-w-0 flex-1 px-1 text-small";
    const app = ({ name, source = name }: App): TemplateResult => {
      const on = player?.attributes.source === source;
      return button(name, () => this._playerDo("select_source", { source }), {
        pressed: on,
        cls: cx(look, on && "border border-mint bg-mintbg"),
      });
    };
    return html`<div
      class="flex gap-2"
      role="group"
      aria-label=${t(hass, "remote.apps")}
    >
      ${shown.map(app)}
      ${
        all.length > shown.length
          ? button(
              t(hass, "common.show_all", { n: all.length }),
              () => {
                if (hass && player && !inEditor(this))
                  openApps(hass, {
                    name: this._name(),
                    entity: player.entity_id,
                    apps: all,
                  });
              },
              { cls: look },
            )
          : nothing
      }
    </div>`;
  }

  protected content(): TemplateResult {
    const { hass } = this;
    const on = isDeviceOn(hass, this._device);
    const offline = deviceUnavail(hass, this._device);
    const works = this._works;
    return html`<section
      class="grid grid-cols-1 gap-2.5"
      aria-label=${t(hass, "remote.label", { name: this._name() })}
      @keydown=${(e: KeyboardEvent) => {
        const pad = (e.composedPath()[0] as Element).matches?.(PAD);
        if (works && (pad || this.config.keyboard !== false))
          remoteKey(this, e);
      }}
    >
      ${this._top(on, offline)} ${this._state(works, offline)}
      ${this._surface(works, offline)}
      <div
        class="grid grid-cols-1 gap-2.5 ${works ? "" : "opacity-40"}"
        ?inert=${!works}
      >
        ${this._keys()} ${this._volume.row()} ${this._channels()}
        ${this._apps()}
      </div>
    </section>`;
  }

  getCardSize(): number {
    return 10;
  }

  getGridOptions(): { columns: number; rows: string; min_columns: number } {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }
}
