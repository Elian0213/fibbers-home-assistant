/* The window of a motion sensor: how often it saw something in each hour of today, the last
 * times, and a switch for what belongs to it. */
import { html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { line, row } from "@/foundation/row";
import { missing, status } from "@/foundation/status";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { openBody, WindowBody } from "@/foundation/window-body";
import { fetchRows, onTimes, perHour } from "@shared/history";
import { t } from "@shared/i18n";
import { agoText, timeOfDay } from "@shared/time";
import { fmtState, friendlyName, isUnavail } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

const HOUR = 3600e3;
const LAST = 3;
/** The part of the width a time under the bars needs before "Now". */
const ROOM = 0.22;

interface Config {
  entity: string;
  related: string[];
}

@registerElement("fibbers-motion-window")
export class FibbersMotionWindow extends WindowBody<Config> {
  @state() private _step: "loading" | "failed" | "ready" = "loading";

  private _times: number[] = [];

  /** Midnight, and when it was asked. */
  private _from = 0;

  private _at = 0;

  /** The state it was asked for: a new one asks again. */
  private _seen?: string;

  private _toggles = entityToggles(this);

  connectedCallback(): void {
    super.connectedCallback();
    if (!this._at) this._load();
  }

  protected willUpdate(changed: PropertyValues): void {
    const now = this.hass?.states[this.config.entity]?.state;
    if (changed.has("hass") && this._step === "ready" && now !== this._seen)
      this._load(true);
  }

  private _load = async (quiet = false): Promise<void> => {
    const { hass } = this;
    if (!hass) return;
    const { entity } = this.config;
    this._at = Date.now();
    this._from = new Date(this._at).setHours(0, 0, 0, 0);
    this._seen = hass.states[entity]?.state;
    if (!quiet) this._step = "loading";
    try {
      this._times = onTimes(
        await fetchRows(hass, entity, new Date(this._from), new Date(this._at)),
      );
      this._step = "ready";
      this.requestUpdate();
    } catch (_e) {
      if (!quiet) this._step = "failed";
    }
  };

  private _bars(): TemplateResult {
    const { hass } = this;
    const hours = Math.floor((this._at - this._from) / HOUR) + 1;
    const counts = perHour(this._times, this._from, hours);
    const most = Math.max(...counts, 1);
    const times = t(hass, "motion.times", {
      count: this._times.length,
      n: this._times.length,
    });
    return html`<section>
      <div class="flex items-baseline justify-between gap-3">
        <h3 class="${type.name} m-0 text-ink">${t(hass, "motion.today")}</h3>
        <span class="${type.small} tabular-nums text-muted">${times}</span>
      </div>
      <div class="mt-3 flex h-[96px] items-end gap-[3px]" aria-hidden="true">
        ${counts.map((count) =>
          count
            ? html`<span
                class="min-h-[4px] flex-1 rounded-t-box bg-mint"
                style="height:${(count / most) * 100}%"
              ></span>`
            : html`<span class="h-[3px] flex-1 rounded-inner bg-line"></span>`,
        )}
      </div>
      <div
        class="${type.caption} relative mt-2 h-[16px] tabular-nums text-muted"
        aria-hidden="true"
      >
        ${[0, 6, 12, 18]
          .filter((hour) => (hours - hour) / hours >= ROOM)
          .map(
            (hour) =>
              html`<span
                class="absolute top-0"
                style="left:${(hour / hours) * 100}%"
                >${timeOfDay(hass, this._from + hour * HOUR)}</span
              >`,
          )}
        <span class="absolute right-0 top-0"
          >${t(hass, "sensor.axis_now")}</span
        >
      </div>
    </section>`;
  }

  private _last(): TemplateResult {
    const { hass } = this;
    return html`<section>
      <h3 class="${type.name} m-0 pb-2 text-ink">
        ${t(hass, "motion.last_times")}
      </h3>
      <ul class="m-0 list-none border-t border-line p-0">
        ${this._times
          .slice(-LAST)
          .reverse()
          .map((time) =>
            row({
              name: timeOfDay(hass, time),
              second: agoText(time, hass, Math.max(time, this._at)),
            }),
          )}
      </ul>
    </section>`;
  }

  /** What belongs to the sensor, each with its switch. */
  private _related(): TemplateResult | typeof nothing {
    const { hass } = this;
    const { related } = this.config;
    if (!hass || !related.length) return nothing;
    return html`<div class="grid grid-cols-1 gap-2">
      ${related.map((id) => {
        const st = hass.states[id];
        if (!st) return missing(hass, id, "related");
        const name = friendlyName(st, id);
        return html`<div class="border-t border-line">
          ${line({
            name,
            offline: isUnavail(st) ? t(hass, "common.offline") : undefined,
            control: onOff(this._toggles(id, name)),
          })}
        </div>`;
      })}
    </div>`;
  }

  protected content(): unknown {
    const { hass } = this;
    if (this._step === "loading")
      return status(hass, { kind: "loading", within: true });
    if (this._step === "failed")
      return status(hass, {
        kind: "error",
        title: t(hass, "sensor.failed"),
        action: { run: () => this._load() },
        within: true,
      });
    return html`${
      this._times.length
        ? html`${this._bars()} ${this._last()}`
        : status(hass, {
            kind: "empty",
            title: t(hass, "motion.none"),
            within: true,
          })
    }
    ${this._related()}`;
  }
}

/**
 * Open the window of a motion sensor.
 * @param related — entities that belong to it, e.g. the light it switches on; each gets a switch
 */
export function openMotion(
  hass: HomeAssistant,
  entityId: string,
  related: string[] = [],
): void {
  const name = hass.states[entityId]?.attributes.friendly_name;
  if (!hass.states[entityId]) return;
  openBody<Config>(
    "fibbers-motion-window",
    { entity: entityId, related },
    {
      heading: name || entityId,
      line: (now) => {
        const st = now.states[entityId];
        if (!st || isUnavail(st)) return t(now, "common.offline");
        const over = st.state === "off" ? Date.parse(st.last_changed) : NaN;
        return Number.isNaN(over) ? fmtState(now, st) : agoText(over, now);
      },
      hass,
      entity: entityId,
    },
  );
}
