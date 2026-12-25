/* The window of a sensor with a number: its last 24 hours, 7 days or 30 days as a graph, the
 * lowest, usual and highest value, and what else its device measures. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { chip } from "@/foundation/chip";
import { row } from "@/foundation/row";
import { empty, failed, loading } from "@/foundation/states";
import { type } from "@/foundation/type";
import { openBody, WindowBody } from "@/foundation/window-body";
import {
  fetchRows,
  reading,
  timed,
  timePaths,
  type Point,
} from "@shared/history";
import { langOf, t } from "@shared/i18n";
import { agoText, timeOfDay, weekdayShort } from "@shared/time";
import { fmtState, isUnavail } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const RANGES = { h24: DAY, d7: 7 * DAY, d30: 30 * DAY } as const;
type Range = keyof typeof RANGES;

const W = 300;
const H = 170;

interface Config {
  entity: string;
  name: string;
}

/** An hour of statistics. */
interface Hour {
  start: number;
  mean?: number | null;
  min?: number | null;
  max?: number | null;
}

/** The registries Home Assistant keeps next to the states. */
interface Registries {
  entities?: Record<
    string,
    {
      entity_id: string;
      device_id?: string | null;
      area_id?: string | null;
      name?: string | null;
      hidden?: boolean;
      entity_category?: string | null;
      display_precision?: number | null;
    }
  >;
  devices?: Record<string, { area_id?: string | null }>;
  areas?: Record<string, { name?: string }>;
}

const registries = (hass: HomeAssistant | undefined): Registries =>
  (hass ?? {}) as unknown as Registries;

const unitOf = (hass: HomeAssistant | undefined, id: string): string =>
  hass?.states[id]?.attributes.unit_of_measurement ?? "";

/** The decimals Home Assistant shows it with, else those of the state. */
function decimalsOf(hass: HomeAssistant | undefined, id: string): number {
  const set = registries(hass).entities?.[id]?.display_precision;
  if (set != null) return set;
  const shown = hass?.states[id]?.state.split(".")[1] ?? "";
  return Math.min(shown.length, 2);
}

const known = (values: (number | null | undefined)[]): number[] =>
  values.filter((v): v is number => v != null && Number.isFinite(v));

/** Round values to draw between, with one exactly in the middle. */
function axis(low: number, high: number): { min: number; max: number } {
  const rough = (high - low) / 4 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * ([1, 2, 5].find((n) => n * power >= rough - 1e-9) ?? 10);
  const min = Math.floor(low / step + 1e-9) * step;
  let max = Math.ceil(high / step - 1e-9) * step;
  if (max === min) max += 2 * step;
  if (Math.round((max - min) / step) % 2) max += step;
  return { min, max };
}

@registerElement("fibbers-temperature-window")
export class FibbersTemperatureWindow extends WindowBody<Config> {
  @state() private _range: Range = "h24";

  @state() private _step: "loading" | "failed" | "ready" = "loading";

  private _day: Point[] = [];

  private _hours: Hour[] = [];

  /** When it was asked. */
  private _at = 0;

  connectedCallback(): void {
    super.connectedCallback();
    if (!this._at) this._load();
  }

  private _load = async (): Promise<void> => {
    const { hass } = this;
    if (!hass) return;
    const { entity } = this.config;
    this._at = Date.now();
    this._step = "loading";
    try {
      const [rows, hours] = await Promise.all([
        fetchRows(hass, entity, new Date(this._at - DAY), new Date(this._at)),
        // A sensor without statistics, or a recorder that doesn't keep them.
        hass
          .callWS<Record<string, Hour[]>>({
            type: "recorder/statistics_during_period",
            start_time: new Date(this._at - RANGES.d30).toISOString(),
            end_time: new Date(this._at).toISOString(),
            statistic_ids: [entity],
            period: "hour",
            types: ["mean", "min", "max"],
          })
          .then(
            (found) => found?.[entity] ?? [],
            () => [],
          ),
      ]);
      this._day = timed(rows);
      this._hours = hours.filter((h) => h.mean != null);
      this._step = "ready";
    } catch (_e) {
      this._step = "failed";
    }
  };

  private _say(value: number, decimals?: number): string {
    const { entity } = this.config;
    return reading(
      this.hass,
      value,
      unitOf(this.hass, entity),
      decimals ?? decimalsOf(this.hass, entity),
    );
  }

  /** What the picked range shows: the line, and the lowest and highest of it. */
  private _shown(): { points: Point[]; low: number[]; high: number[] } {
    if (this._range === "h24") {
      const values = known(this._day.map((p) => p.v));
      return { points: this._day, low: values, high: values };
    }
    const hours = this._hours.filter(
      (h) => h.start >= this._at - RANGES[this._range],
    );
    return {
      points: hours.map((h) => ({ t: h.start, v: h.mean ?? null })),
      low: known(hours.map((h) => h.min ?? h.mean)),
      high: known(hours.map((h) => h.max ?? h.mean)),
    };
  }

  private _chips(): TemplateResult {
    return html`<div class="grid grid-cols-3 gap-2">
      ${(Object.keys(RANGES) as Range[]).map((range) =>
        chip({
          label: t(this.hass, `sensor.${range}`),
          on: range === this._range,
          onTap: () => {
            this._range = range;
          },
        }),
      )}
    </div>`;
  }

  /** Five moments under the graph, the last one now. */
  private _times(): string[] {
    const lang = langOf(this.hass);
    const from = this._at - RANGES[this._range];
    const said = (time: number): string => {
      if (this._range === "h24")
        return timeOfDay(this.hass, Math.round(time / HOUR) * HOUR);
      if (this._range === "d7") return weekdayShort(new Date(time), lang);
      return new Date(time).toLocaleDateString(lang, {
        day: "numeric",
        month: "short",
      });
    };
    return [
      ...[0, 1, 2, 3].map((n) => said(from + (n * RANGES[this._range]) / 4)),
      t(this.hass, "sensor.axis_now"),
    ];
  }

  private _graph(points: Point[], low: number, high: number): TemplateResult {
    const { min, max } = axis(low, high);
    const { line, area } = timePaths(points, W, H, {
      from: this._at - RANGES[this._range],
      to: this._at,
      min,
      max,
      maxStep: this._range === "h24" ? undefined : 1.5 * HOUR,
    });
    const whole = [min, max].every(Number.isInteger) && (max - min) % 2 === 0;
    const unit = unitOf(this.hass, this.config.entity);
    const along = (value: number): string =>
      reading(
        this.hass,
        value,
        unit.startsWith("°") || unit === "%" ? unit : "",
        whole ? 0 : decimalsOf(this.hass, this.config.entity) || 1,
      );
    return html`<figure
      class="${type.caption} m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-2 tabular-nums text-ink2"
    >
      <div class="relative h-[170px]">
        ${[0, 50, 100].map(
          (top) =>
            html`<span
              class="absolute inset-x-0 border-t border-line"
              style="top:${top}%"
            ></span>`,
        )}
        <svg
          role="img"
          aria-label=${t(this.hass, "sensor.between", {
            name: this.config.name,
            range: t(this.hass, `sensor.${this._range}`),
            low: this._say(low),
            high: this._say(high),
          })}
          viewBox="0 0 ${W} ${H}"
          preserveAspectRatio="none"
          class="absolute inset-0 h-full w-full text-accent"
        >
          <path d=${area} style="fill:currentColor;opacity:0.14"></path>
          <path
            d=${line}
            style="fill:none;stroke:currentColor;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke"
          ></path>
        </svg>
      </div>
      <div
        class="-my-[8px] flex h-[186px] flex-col justify-between text-right"
        aria-hidden="true"
      >
        ${[max, (min + max) / 2, min].map(
          (value) => html`<span>${along(value)}</span>`,
        )}
      </div>
      <div class="flex justify-between gap-1">
        ${this._times().map((said) => html`<span>${said}</span>`)}
      </div>
    </figure>`;
  }

  private _values(low: number, high: number): TemplateResult {
    const usual = known(this._hours.map((h) => h.mean));
    const found = [
      ["sensor.lowest", this._say(low)],
      ...(usual.length
        ? [
            [
              "sensor.usual",
              this._say(
                usual.reduce((sum, v) => sum + v, 0) / usual.length,
                Math.max(1, decimalsOf(this.hass, this.config.entity)),
              ),
            ],
          ]
        : []),
      ["sensor.highest", this._say(high)],
    ];
    return html`<dl
      class="m-0 grid gap-2 ${found.length === 3 ? "grid-cols-3" : "grid-cols-2"}"
    >
      ${found.map(
        ([key, value]) =>
          html`<div class="min-w-0 rounded-[14px] bg-card2 p-3">
            <dt class="${type.small} text-ink2 [overflow-wrap:anywhere]">
              ${t(this.hass, key)}
            </dt>
            <dd class="${type.heading} m-0 tabular-nums text-ink">${value}</dd>
          </div>`,
      )}
    </dl>`;
  }

  /** What else the device of this sensor measures. */
  private _others(): TemplateResult | typeof nothing {
    const { hass } = this;
    const { entities = {} } = registries(hass);
    const device = entities[this.config.entity]?.device_id;
    if (!hass || !device) return nothing;
    const others = Object.values(entities).filter(
      (e) =>
        e.device_id === device &&
        e.entity_id !== this.config.entity &&
        !e.hidden &&
        e.entity_category !== "config" &&
        hass.states[e.entity_id],
    );
    if (!others.length) return nothing;
    return html`<section>
      <h3 class="${type.name} m-0 pb-2 text-ink">
        ${t(hass, "sensor.same_device")}
      </h3>
      <ul class="m-0 list-none border-t border-line p-0">
        ${others.map((e) => {
          const st = hass.states[e.entity_id];
          const name = e.name || st.attributes.friendly_name || e.entity_id;
          if (isUnavail(st))
            return row({ name, offline: t(hass, "common.offline") });
          const n = st.state === "" ? NaN : Number(st.state);
          return Number.isFinite(n)
            ? row({
                name,
                value: reading(
                  hass,
                  n,
                  unitOf(hass, e.entity_id),
                  e.display_precision ?? undefined,
                ),
              })
            : row({ name, second: fmtState(hass, st) });
        })}
      </ul>
    </section>`;
  }

  protected content(): unknown {
    const { hass } = this;
    if (this._step === "loading") return loading(hass);
    if (this._step === "failed")
      return failed(hass, t(hass, "sensor.failed"), this._load);
    const { points, low, high } = this._shown();
    if (!low.length)
      return html`${this._hours.length ? this._chips() : nothing}
      ${empty(t(hass, "sensor.no_history"))} ${this._others()}`;
    const lowest = Math.min(...low);
    const highest = Math.max(...high);
    return html`${this._hours.length ? this._chips() : nothing}
    ${this._graph(points, lowest, highest)} ${this._values(lowest, highest)}
    ${this._others()}`;
  }
}

/** "Inside" after a number: "20.4° inside". An abbreviation keeps its capitals. */
const afterNumber = (name: string, lang: string): string =>
  /^\p{Lu}\p{Ll}/u.test(name)
    ? name.charAt(0).toLocaleLowerCase(lang) + name.slice(1)
    : name;

/**
 * Open the window of a sensor with a number.
 * @param name — what the card calls it; without it the name of the entity
 */
export function openTemperature(
  hass: HomeAssistant,
  entityId: string,
  name?: string,
): void {
  const first = hass.states[entityId];
  if (!first) return;
  const label = name || first.attributes.friendly_name || entityId;
  const { entities, devices, areas } = registries(hass);
  const entry = entities?.[entityId];
  const area =
    areas?.[entry?.area_id ?? devices?.[entry?.device_id ?? ""]?.area_id ?? ""]
      ?.name;
  const valueOf = (now: HomeAssistant): number => {
    const st = now.states[entityId];
    return !st || isUnavail(st) || st.state === "" ? NaN : Number(st.state);
  };
  openBody<Config>(
    "fibbers-temperature-window",
    { entity: entityId, name: label },
    {
      heading: (now) => {
        const value = valueOf(now);
        return Number.isFinite(value)
          ? `${reading(now, value, unitOf(now, entityId), decimalsOf(now, entityId))} ${afterNumber(label, langOf(now))}`
          : label;
      },
      line: (now) => {
        const measured = Date.parse(now.states[entityId]?.last_updated ?? "");
        return [
          area,
          Number.isFinite(valueOf(now))
            ? Number.isFinite(measured) && agoText(measured, now)
            : t(now, "common.offline"),
        ]
          .filter(Boolean)
          .join(", ");
      },
      hass,
      entity: entityId,
    },
  );
}
