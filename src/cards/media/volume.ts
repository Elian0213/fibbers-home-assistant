/* The volume of a player: quieter, a slider, louder and mute. One without a level has only the
 * buttons. */
import {
  html,
  nothing,
  type ReactiveControllerHost,
  type TemplateResult,
} from "lit";

import { button } from "@/foundation/button";
import { glyph } from "@/foundation/glyph";
import { SlideBar, slider } from "@/foundation/slider";
import { noAnswer } from "@/foundation/switch";
import { t } from "@shared/i18n";
import { clamp, friendlyName } from "@shared/util";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

import { supports } from "./player-state";
import { Repeat } from "./repeat";

const STEP = 5;
const KEY_MS = 120;

type Host = ReactiveControllerHost & { hass?: HomeAssistant };

/** A key of a remote: what it does, or nothing when the device hasn't it. */
type Keys = (
  key: "volume_up" | "volume_down" | "volume_mute",
) => (() => void) | undefined;

export class Volume {
  readonly bar: SlideBar;

  private _repeat: Repeat;

  private _stepped = -Infinity;

  /**
   * @param _player — the player it's about; another one than the card is about can have the sound
   * @param _keys — of a remote, which go before the steps of the player
   * @param _name — what the card calls the player
   */
  constructor(
    private _host: Host,
    private _player: () => string | undefined,
    private _keys: Keys = () => undefined,
    private _name: () => string | undefined = () => undefined,
  ) {
    this._repeat = new Repeat(_host);
    this.bar = new SlideBar(_host, {
      current: () => Math.round((this._level ?? 0) * 100),
      commit: (pct) => this._ask("volume_set", { volume_level: pct / 100 }),
      keyStep: STEP,
    });
  }

  private get _st(): HassEntity | undefined {
    return this._host.hass?.states[this._player() ?? ""];
  }

  private get _level(): number | undefined {
    return this._st?.attributes.volume_level ?? undefined;
  }

  private _ask(
    service: string,
    data: Record<string, unknown> = {},
  ): Promise<unknown> {
    const { hass } = this._host;
    const player = this._player() ?? "";
    return Promise.resolve(
      hass?.callService("media_player", service, {
        entity_id: player,
        ...data,
      }),
    ).catch((e) => {
      noAnswer(
        hass,
        this._name() ?? friendlyName(hass?.states[player], player),
      );
      throw e; // the slider goes back
    });
  }

  private _do(service: string, data?: Record<string, unknown>): void {
    this._ask(service, data).catch(() => {});
  }

  /** Whether there is a level to set. */
  private get _sets(): boolean {
    return this._level != null && supports(this._st, "VOLUME_SET");
  }

  /** What louder or quieter does; nothing when it can't. */
  private _go(way: 1 | -1): (() => void) | undefined {
    if (this._sets)
      return () => this.bar.set(clamp(this.bar.value + way * STEP, 0, 100));
    const service = way > 0 ? "volume_up" : "volume_down";
    return (
      this._keys(service) ??
      (supports(this._st, "VOLUME_STEP") ? () => this._do(service) : undefined)
    );
  }

  private get _muted(): boolean {
    return !!this._st?.attributes.is_volume_muted;
  }

  private _switchSound(): (() => void) | undefined {
    return (
      this._keys("volume_mute") ??
      (supports(this._st, "VOLUME_MUTE")
        ? () => this._do("volume_mute", { is_volume_muted: !this._muted })
        : undefined)
    );
  }

  /** One step, for a key. A key that is held repeats faster than a player can follow. */
  step = (way: 1 | -1): void => {
    const now = performance.now();
    if (!this._sets && now - this._stepped < KEY_MS) return;
    this._stepped = now;
    this._go(way)?.();
  };

  /** Another player, or another page: nothing goes on. */
  leave(): void {
    this._repeat.stop();
    this.bar.pointer.abort();
    this.bar.settle();
  }

  mute = (): void => this._switchSound()?.();

  /** The row, or nothing when there is no volume. */
  row(): TemplateResult | typeof nothing {
    const { hass } = this._host;
    const sets = this._sets;
    const mutes = this._switchSound();
    if (!this._go(1) && !mutes) return nothing;
    const muted = this._muted;
    const step = (way: 1 | -1): TemplateResult | typeof nothing => {
      const go = this._go(way);
      if (!go) return nothing;
      return this._repeat.held(go, (tap) =>
        button(glyph(way > 0 ? "plus" : "minus"), tap, {
          name: t(hass, way > 0 ? "media.louder" : "media.quieter"),
          tall: true,
          cls: sets ? "w-[60px] flex-none px-0" : "min-w-0 flex-1 px-0",
        }),
      );
    };
    return html`<div
      class="flex gap-2"
      role="group"
      aria-label=${t(hass, "media.volume")}
    >
      ${step(-1)}
      ${
        sets
          ? html`<div class="min-w-0 flex-1">
              ${slider({
                bar: this.bar,
                label: t(hass, "media.volume"),
                text: muted ? t(hass, "media.muted") : undefined,
                tall: true,
                short: true,
              })}
            </div>`
          : nothing
      }
      ${step(1)}
      ${
        mutes
          ? button(glyph(muted ? "muted" : "sound"), mutes, {
              name: t(hass, muted ? "media.unmute" : "media.mute"),
              tall: true,
              cls: "w-14 flex-none px-0",
            })
          : nothing
      }
    </div>`;
  }
}
