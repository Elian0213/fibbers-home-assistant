/* A number from the house, with or without its graph, or a few of them.
 *
 *   type: custom:fibbers-sensor
 *   entity: sensor.kitchen_temperature      # or a weather entity: what comes next
 *   graph: true                             # of the last 24 hours; the weather always has one
 *   limit: input_number.darker_than         # a dashed line in it, or a number
 *
 *   metrics:                                # several, two beside each other
 *     - { entity: sensor.cpu, name: Processor, secondary: Quiet }
 *   bars: true                              # each with a bar, up to its `max` */
import { css, html, nothing, svg, type TemplateResult } from "lit";

import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { isNumericSensor, pickWhere, registerCard } from "@core/register";
import { arrow } from "@/foundation/row";
import { missing } from "@/foundation/status";
import { type } from "@/foundation/type";
import { legend } from "@/foundation/bars";
import { cx } from "@/foundation/variants";
import { HomeCard } from "@cards/home/home-card";
import { type ActionConfig, runAction } from "@shared/actions";
import {
  HistoryController,
  lowestBetween,
  type Point,
  reading,
  sparklinePaths,
  timePaths,
} from "@shared/history";
import { t } from "@shared/i18n";
import "@shared/icon";
import { whenText, timeOfDay } from "@shared/time";
import { clamp, fmtNum, fmtState, friendlyName, isUnavail } from "@shared/util";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { openTemperature } from "./temperature-window";
import {
  ahead,
  conditionText,
  degrees,
  type Forecast,
  ForecastFeed,
  isWet,
  onDay,
  pictureFor,
  turn,
} from "./weather-util";
import { openWeather } from "./weather-window";

const HOURS = 24;
const NIGHT_HOURS = 8;
const GRAPH = { width: 150, height: 48 };

interface Metric {
  entity: string;
  name?: string;
  icon?: string;
  unit?: string;
  decimals?: number;
  /** The second line. */
  secondary?: string;
  /** What a full bar is. */
  max?: number;
  /** The date of a moment, instead of how long ago it was. */
  absolute_time?: boolean;
  tap_action?: ActionConfig;
}

interface SensorConfig extends LovelaceCardConfig, Partial<Metric> {
  graph?: boolean;
  /** A dashed line in the graph: a number, or the helper that has it. */
  limit?: number | string;
  /** What that line means. */
  limit_name?: string;
  metrics?: Metric[];
  bars?: boolean;
}

const FIELDS = {
  entity: { label: "Entity", required: true, selector: { entity: {} } },
  name: { label: "Name", selector: { text: {} } },
  icon: { label: "Icon", selector: { icon: {} } },
  unit: { label: "Unit", selector: { text: {} } },
  decimals: {
    label: "Decimals",
    selector: { number: { min: 0, max: 4, mode: "box" } },
  },
  secondary: { label: "Second line", selector: { text: {} } },
  max: { label: "Full bar", selector: { number: { mode: "box" } } },
  absolute_time: { label: "Date, not ago", selector: { boolean: {} } },
  tap_action: { label: "Tap action", selector: { ui_action: {} } },
};

const SCHEMA = [
  ...Object.entries(FIELDS)
    .filter(([name]) => name !== "max")
    .map(([name, { selector }]) => ({ name, selector })),
  { name: "graph", selector: { boolean: {} } },
  {
    name: "limit",
    selector: { entity: { domain: ["input_number", "number"] } },
  },
  { name: "limit_name", selector: { text: {} } },
  {
    name: "metrics",
    selector: {
      object: { multiple: true, label_field: "name", fields: FIELDS },
    },
  },
  { name: "bars", selector: { boolean: {} } },
];

const isWeather = (id = ""): boolean => id.startsWith("weather.");

@registerCard(
  "fibbers-sensor",
  "Fibbers Sensor",
  "A number from the house with or without its graph, the weather, or a few numbers.",
  {
    docs: "cards-home-sensor",
    suggest: (hass, id) => {
      if (isWeather(id)) return { entity: id };
      if (isNumericSensor(hass.states[id], "temperature", "humidity"))
        return { entity: id, graph: true };
      return isNumericSensor(hass.states[id]) ? { entity: id } : null;
    },
  },
)
export class FibbersSensor extends HomeCard<SensorConfig> {
  private _history = new HistoryController(this);

  private _feed = new ForecastFeed(this, ["daily", "hourly"]);

  static styles = [
    ...HomeCard.styles,
    css`
      /* As high as its neighbour in a row of tiles. */
      :host {
        height: 100%;
      }
    `,
  ];

  static getStubConfig(
    hass: HomeAssistant,
    entities: string[],
    others: string[],
  ): SensorConfig {
    return {
      type: "custom:fibbers-sensor",
      entity:
        pickWhere(hass, entities, others, isNumericSensor) ?? "sensor.example",
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected problem({ entity, metrics }: SensorConfig): string | undefined {
    if (metrics == null) return entity ? undefined : "set entity or metrics";
    if (!Array.isArray(metrics) || !metrics.length)
      return "metrics must be a list with something in it";
    return metrics.every((m) => m?.entity)
      ? undefined
      : "every metric needs an entity";
  }

  setConfig(config: SensorConfig): void {
    super.setConfig(config);
    this._history.reset();
  }

  protected watched(): string[] {
    const { entity, limit, metrics } = this.config;
    return [entity, limit, ...(metrics ?? []).map((m) => m.entity)].filter(
      (id): id is string => typeof id === "string" && !!id,
    );
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._ask();
  }

  // For every new hass, also when nothing is drawn: a refusal is tried again a moment later. Never
  // after its own drawing: an answer draws, and would ask again.
  protected shouldUpdate(changed: Map<PropertyKey, unknown>): boolean {
    if (changed.has("hass") || changed.has("config")) this._ask();
    return super.shouldUpdate(changed);
  }

  private async _ask(): Promise<void> {
    await this.updateComplete;
    const { hass, config, isConnected } = this;
    if (!hass || !isConnected || !config?.entity || config.metrics) return;
    if (isWeather(config.entity)) this._feed.sync(hass, config.entity);
    else if (config.graph) this._history.fetch(hass, config.entity, HOURS);
  }

  /** As many as the config or Home Assistant asks for. */
  private _decimals({ entity, decimals }: Metric): number | undefined {
    return (
      decimals ?? this.hass?.entities?.[entity]?.display_precision ?? undefined
    );
  }

  // --- what it says -------------------------------------------------------------

  private _nameOf({ name, entity }: Metric): string {
    const st = this.hass?.states[entity];
    return (
      name ??
      (isWeather(entity) && !st?.attributes.friendly_name
        ? t(this.hass, "weather.default_name")
        : friendlyName(st, entity))
    );
  }

  /** The number and its unit, or a word without one. */
  private _value(
    st: HassEntity,
    metric: Metric,
  ): { text: string; unit: string } {
    const { unit, absolute_time: date } = metric;
    const { hass } = this;
    const n = st.state.trim() === "" ? NaN : Number(st.state.replace(",", "."));
    if (Number.isFinite(n)) {
      return {
        text: fmtNum(hass, n, this._decimals(metric)),
        unit: unit ?? st.attributes.unit_of_measurement ?? "",
      };
    }
    const at = Date.parse(st.state);
    if (
      st.attributes.device_class === "timestamp" &&
      !date &&
      !Number.isNaN(at)
    )
      return { text: whenText(at, hass), unit: "" };
    return { text: fmtState(hass, st), unit: "" };
  }

  /** What a tap does, or nothing. */
  private _tap({
    entity,
    name,
    tap_action: tap,
  }: Metric): (() => void) | undefined {
    const { hass } = this;
    if (tap?.action === "none" || !hass) return undefined;
    return () => {
      if (inEditor(this)) return;
      if (tap) runAction(tap, hass, this, entity);
      else if (isWeather(entity)) openWeather(hass, entity);
      else if (this.config.graph) openTemperature(hass, entity, name);
      else runAction({ action: "more-info" }, hass, this, entity);
    };
  }

  private _surface(
    look: string,
    inner: TemplateResult,
    tap?: () => void,
  ): TemplateResult {
    return tap
      ? html`<button
          type="button"
          class="${look} w-full cursor-pointer text-left hover:brightness-110"
          @click=${tap}
        >
          ${inner}
        </button>`
      : html`<div class=${look}>${inner}</div>`;
  }

  // --- only the number --------------------------------------------------------------

  private _number(metric: Metric): TemplateResult {
    const { hass } = this;
    const { entity, icon, secondary } = metric;
    const st = hass?.states[entity];
    const name = this._nameOf(metric);
    if (hass && !st) return missing(hass, entity, "entity", name);
    const offline = isUnavail(st);
    const value = st && !offline ? this._value(st, metric) : undefined;
    const second = offline ? t(hass, "common.offline") : secondary;
    return this._surface(
      "flex h-full min-h-[67px] items-center gap-3 rounded-box bg-card p-3",
      html`<fib-icon
          class="size-[26px] flex-none text-muted [--mdc-icon-size:26px]"
          icon=${icon ?? st?.attributes.icon ?? "solar:widget-bold-duotone"}
        ></fib-icon>
        <span class="min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere]">
          <span
            class="${type.small} block ${offline ? "font-semibold text-ink" : "leading-[18px] text-muted"}"
            >${name}</span
          >
          ${
            value
              ? html`<b class="${type.heading} block tabular-nums text-ink"
                  >${value.text}${
                    value.unit
                      ? html`<span
                          class="${type.small} ml-1 font-normal text-muted"
                          >${value.unit}</span
                        >`
                      : nothing
                  }</b
                >`
              : nothing
          }
          ${
            second
              ? html`<span
                  class="${type.small} block ${offline ? "text-orange" : "text-muted"}"
                  >${second}</span
                >`
              : nothing
          }
        </span>`,
      offline ? undefined : this._tap(metric),
    );
  }

  private _bar(metric: Metric): TemplateResult {
    const { hass } = this;
    const { entity, secondary, max = 100 } = metric;
    const st = hass?.states[entity];
    const n = Number(st?.state || NaN);
    if (!st || !Number.isFinite(n)) return this._number(metric);
    const { text, unit } = this._value(st, metric);
    const short = unit.startsWith("°") ? "°" : unit;
    return this._surface(
      "block h-full rounded-box bg-card p-3",
      html`<span class="${type.small} block text-muted"
          >${this._nameOf(metric)}</span
        >
        <b
          class="block font-number text-[34px] leading-9 font-normal tabular-nums text-ink"
          >${`${text}${["°", "%"].includes(short) ? "" : " "}${short}`}</b
        >
        <span class="mt-2 block h-2.5 overflow-hidden rounded-inner bg-track"
          ><span
            class="block h-full rounded-inner bg-mint"
            style="width:${clamp((n / max) * 100, 0, 100)}%"
          ></span
        ></span>
        ${
          secondary
            ? html`<span class="${type.small} mt-1.5 block text-muted"
                >${secondary}</span
              >`
            : nothing
        }`,
      this._tap(metric),
    );
  }

  // --- with a graph ---------------------------------------------------------------------

  private _tile(
    metric: Metric,
    {
      icon,
      value,
      second,
      graph,
      offline,
    }: {
      icon: string;
      value: string;
      second?: string;
      graph: unknown;
      offline: boolean;
    },
  ): TemplateResult {
    const words = "hyphens-auto [overflow-wrap:anywhere]";
    return this._surface(
      "flex h-full flex-col rounded-box bg-card p-[15px]",
      html`<span
          class="flex items-center justify-between gap-2 text-[15px] leading-[22.5px] text-muted"
        >
          <span class="flex min-w-0 items-center gap-2">
            <fib-icon
              class="size-5 flex-none [--mdc-icon-size:20px]"
              icon=${icon}
            ></fib-icon>
            <span class="min-w-0 ${words}">${this._nameOf(metric)}</span>
          </span>
          ${offline ? nothing : arrow}
        </span>
        ${
          offline
            ? html`<span class="${type.small} mt-2 block text-orange"
                >${t(this.hass, "common.offline")}</span
              >`
            : html`<b class="${type.figure} mt-2 block font-normal text-ink"
                  >${value}</b
                >
                ${
                  second
                    ? html`<span class="${type.small} ${words} block text-muted"
                        >${second}</span
                      >`
                    : nothing
                }
                <span class="mt-2.5 block">${graph}</span>`
        }`,
      offline ? undefined : this._tap(metric),
    );
  }

  private _lines(
    { line, area }: { line: string; area: string },
    from: string,
    to: string,
    tone: string,
    limit?: number,
  ): TemplateResult {
    const { width, height } = GRAPH;
    return html`<svg
        viewBox="0 0 ${width} ${height}"
        preserveAspectRatio="none"
        class="block h-12 w-full overflow-visible ${tone}"
        aria-hidden="true"
      >
        <path d=${area} fill="currentColor" opacity="0.16"></path>
        <path
          d=${line}
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linejoin="round"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        ></path>
        ${
          limit == null
            ? nothing
            : svg`<path d="M0 ${limit.toFixed(1)}H${width}" fill="none" style="stroke:var(--color-ink)" stroke-width="2" stroke-dasharray="6 4" vector-effect="non-scaling-stroke" data-limit></path>`
        }
      </svg>
      <span
        class="${type.caption} mt-1 flex justify-between gap-2 tabular-nums text-muted"
        ><span>${from}</span><span>${to}</span></span
      >`;
  }

  /** The lowest of last night, 00:00 to 08:00. */
  private _lastNight(
    points: Point[] | null,
    unit: string,
    decimals?: number,
  ): string | undefined {
    const midnight = new Date().setHours(0, 0, 0, 0);
    const until = Math.min(Date.now(), midnight + NIGHT_HOURS * 3600e3);
    const lowest = points && lowestBetween(points, midnight, until);
    return lowest == null
      ? undefined
      : t(this.hass, "sensor.last_night", {
          value: reading(this.hass, lowest, unit, decimals),
        });
  }

  private _history24(): TemplateResult {
    const { hass } = this;
    const { points, series, settled } = this._history;
    if (!points || !series || series.length < 2)
      return settled
        ? html`<span class="${type.small} flex h-12 items-center text-muted"
            >${t(hass, "graph.no_history")}</span
          >`
        : html`<span
            class="block h-12 animate-pulse rounded-box bg-card2"
          ></span>`;
    const to = Date.now();
    const { width, height } = GRAPH;
    const { limit: line, limit_name: name } = this.config;
    const limit = Number(
      typeof line === "string" ? (hass?.states[line]?.state ?? NaN) : line,
    );
    const range = { from: to - HOURS * 3600e3, to };
    if (!Number.isFinite(limit))
      return this._lines(
        timePaths(points, width, height, range),
        t(hass, "sensor.ago_24h"),
        t(hass, "sensor.now"),
        "text-mint",
      );
    // The line is always in view, also when the values stay far from it.
    const [low, high] = [
      Math.min(limit, ...series),
      Math.max(limit, ...series),
    ];
    const pad = (high - low || 1) * 0.12;
    const [min, max] = [low - pad, high + pad];
    return html`${this._lines(
      timePaths(points, width, height, { ...range, min, max }),
      t(hass, "sensor.ago_24h"),
      t(hass, "sensor.now"),
      "text-mint",
      height - ((limit - min) / (max - min)) * height,
    )}
    ${name ? legend(name) : nothing}`;
  }

  private _withGraph(metric: Metric, st: HassEntity): TemplateResult {
    const { hass } = this;
    const { icon, secondary } = metric;
    const decimals = this._decimals(metric);
    const unit = metric.unit ?? st.attributes.unit_of_measurement ?? "";
    const n = Number(st.state || NaN);
    return this._tile(metric, {
      icon:
        icon ??
        st.attributes.icon ??
        (st.attributes.device_class === "temperature"
          ? "solar:temperature-bold-duotone"
          : "solar:graph-up-bold-duotone"),
      value: Number.isFinite(n)
        ? reading(hass, n, unit, decimals)
        : fmtState(hass, st),
      second:
        secondary ?? this._lastNight(this._history.points, unit, decimals),
      graph: this._history24(),
      offline: isUnavail(st),
    });
  }

  // --- the weather -----------------------------------------------------------------------

  // "Rain until 22:00", "Dry today", or only the condition when the hours aren't known.
  private _outlook(st: HassEntity, hours: Forecast[], now: number): string {
    const { hass } = this;
    const words = conditionText(hass, st.state);
    if (!hours.length) return words;
    const next = turn(st.state, hours);
    const until = (condition: string): string =>
      t(hass, "weather.until", {
        condition,
        time: timeOfDay(hass, next!.datetime as string),
      });
    if (isWet(st.state)) return next ? until(words) : words;
    return next && onDay(next.datetime as string, now, 0)
      ? until(t(hass, "weather.dry"))
      : t(hass, "weather.dry_today");
  }

  /** The warmest of tomorrow, from the days or else from the hours. */
  private _tomorrow(hours: Forecast[], now: number): string {
    const day = (this._feed.data.daily ?? []).find(
      (f) => f.datetime && onDay(f.datetime, now, 1),
    );
    const warmest = Math.max(
      ...hours
        .filter((f) => onDay(f.datetime as string, now, 1))
        .map((f) => Number(f.temperature))
        .filter(Number.isFinite),
    );
    const said = degrees(day?.temperature) || degrees(warmest);
    return said ? `${t(this.hass, "alarm.tomorrow")} ${said}` : "";
  }

  private _weather(metric: Metric, st: HassEntity): TemplateResult {
    const now = Date.now();
    const offline = st.state === "unavailable";
    const hours = ahead(this._feed.data.hourly, now).slice(0, HOURS);
    const series = [
      st.attributes.temperature,
      ...hours.map((f) => f.temperature),
    ]
      .map(Number)
      .filter(Number.isFinite);
    return this._tile(metric, {
      icon: metric.icon ?? pictureFor(offline ? undefined : st.state),
      value: degrees(st.attributes.temperature) || "—",
      second: metric.secondary ?? this._outlook(st, hours, now),
      graph:
        hours.length && series.length > 1
          ? this._lines(
              sparklinePaths(series, GRAPH.width, GRAPH.height),
              t(this.hass, "weather.now"),
              this._tomorrow(hours, now),
              "text-ink",
            )
          : nothing,
      offline,
    });
  }

  protected content(): TemplateResult {
    const { hass } = this;
    const { entity = "", metrics, graph, bars } = this.config;
    if (metrics)
      return html`<div
        class=${cx(
          "grid grid-cols-2 gap-2",
          metrics.length > 2 && "@min-[720px]:grid-cols-4",
        )}
      >
        ${metrics.map((m) => (bars ? this._bar(m) : this._number(m)))}
      </div>`;
    const metric: Metric = { ...this.config, entity };
    const st = hass?.states[entity];
    if (!graph && !isWeather(entity)) return this._number(metric);
    if (hass && !st)
      return missing(hass, entity, "entity", this._nameOf(metric));
    if (!st) return html``;
    return isWeather(entity)
      ? this._weather(metric, st)
      : this._withGraph(metric, st);
  }

  getGridOptions(): {
    columns: number | string;
    rows: string;
    min_columns?: number;
  } {
    return this.config?.metrics
      ? super.getGridOptions()
      : { columns: 6, rows: "auto", min_columns: 3 };
  }
}
