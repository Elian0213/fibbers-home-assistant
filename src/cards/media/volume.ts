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
import { t } from "@shared/i18n";
import { clamp, isUnavail } from "@shared/util";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

import { supports } from "./player-state";

const STEP = 5;

type Host = ReactiveControllerHost & { hass?: HomeAssistant };

export class Volume {
  readonly bar: SlideBar;

  /** @param _player — the player it's about; another one than the card is about can have the sound */
  constructor(
    private _host: Host,
    private _player: () => string | undefined,
  ) {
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
    return Promise.resolve(
      this._host.hass?.callService("media_player", service, {
        entity_id: this._player(),
        ...data,
      }),
    );
  }

  // Fire and forget: when it's refused the volume stays as it was.
  private _do(service: string, data?: Record<string, unknown>): void {
    this._ask(service, data).catch(() => {});
  }

  /** The row, or nothing when the player has no volume. */
  row(): TemplateResult | typeof nothing {
    const { hass } = this._host;
    const st = this._st;
    if (!st || isUnavail(st)) return nothing;
    const sets = this._level != null && supports(st, "VOLUME_SET");
    const steps = sets || supports(st, "VOLUME_STEP");
    const mutes = supports(st, "VOLUME_MUTE");
    if (!steps && !mutes) return nothing;
    const muted = !!st.attributes.is_volume_muted;
    const go = (way: 1 | -1) => () =>
      sets
        ? this.bar.set(clamp(this.bar.value + way * STEP, 0, 100))
        : this._do(way > 0 ? "volume_up" : "volume_down");
    const step = (way: 1 | -1): TemplateResult =>
      button(glyph(way > 0 ? "plus" : "minus"), go(way), {
        name: t(hass, way > 0 ? "media.louder" : "media.quieter"),
        tall: true,
        cls: sets ? "w-[60px] flex-none px-0" : "min-w-0 flex-1 px-0",
      });
    return html`<div
      class="flex gap-2"
      role="group"
      aria-label=${t(hass, "media.volume")}
    >
      ${steps ? step(-1) : nothing}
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
      ${steps ? step(1) : nothing}
      ${
        mutes
          ? button(
              glyph(muted ? "muted" : "sound"),
              () => this._do("volume_mute", { is_volume_muted: !muted }),
              {
                name: t(hass, muted ? "media.unmute" : "media.mute"),
                tall: true,
                cls: "w-14 flex-none px-0",
              },
            )
          : nothing
      }
    </div>`;
  }
}
