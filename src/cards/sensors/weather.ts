/* Current temp + condition and a short forecast strip from a `weather.*` entity. `variant: tile`
 * is the half-column tile: the temperature, one line of forecast and the next 24 hours. */
import {
  LitElement,
  html,
  css,
  nothing,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { property, state } from "lit/decorators.js";

import { withTile, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { arrow, line, tile } from "@/foundation/row";
import { missing } from "@/foundation/states";
import { type } from "@/foundation/type";
import { updateWindow } from "@/foundation/window";
import { sparklinePaths } from "@shared/history";
import { t, langOf } from "@shared/i18n";
import { timeOfDay } from "@shared/time";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { pickEntity } from "@shared/util";
import { inEditor } from "@core/in-editor";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

import {
  ahead,
  conditionText,
  degrees,
  iconFor,
  isWet,
  onDay,
  pictureFor,
  round,
  dayName,
  turn,
  ForecastFeed,
  type Forecast,
} from "./weather-util";
import { openWeather } from "./weather-window";

interface WeatherConfig extends LovelaceCardConfig {
  entity: string;
  variant?: "tile";
  name?: string;
  days?: number;
}

const VARIANTS = ["tile"];
const GRAPH = { width: 150, height: 48, hours: 24 };

// ha-form schema for the visual editor. Unlisted keys pass through untouched —
// a YAML config round-trips.
const EDITOR_SCHEMA = [
  {
    name: "entity",
    selector: { entity: { domain: "weather" } },
    required: true,
  },
  { name: "name", selector: { text: {} } },
  {
    name: "variant",
    selector: {
      select: {
        mode: "dropdown",
        options: VARIANTS.map((v) => ({ value: v, label: v })),
      },
    },
  },
  { name: "days", selector: { number: { min: 1, max: 10, mode: "box" } } },
];

/**
 * fibbers-weather — current temp + condition and a short forecast strip from a
 * `weather.*` entity; tap for the detail sheet.
 */
@registerCard(
  "fibbers-weather",
  "Fibbers Weather",
  "Current conditions and a short forecast.",
  {
    docs: "cards-status-data-weather",
    suggest: (_hass, id) =>
      id.startsWith("weather.") ? withTile({ entity: id }) : null,
  },
)
export class FibbersWeather extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: WeatherConfig;

  private _feed = new ForecastFeed(this, ["daily"]);

  static styles = [
    twSheet,
    css`
      /* As high as its neighbour in a row of tiles. */
      :host {
        display: block;
        height: 100%;
      }
    `,
  ];

  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): WeatherConfig {
    return {
      type: "custom:fibbers-weather",
      entity: pickEntity(
        "weather",
        entities,
        entitiesFallback,
        "weather.example",
      ),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config; throws when the `weather.*` `entity` is missing so the editor surfaces it. */
  setConfig(config: WeatherConfig): void {
    if (!config || !config.entity) {
      throw new Error(
        "fibbers-weather: `entity` (a weather.* entity) is required",
      );
    }
    if (config.variant != null && !VARIANTS.includes(config.variant)) {
      throw new Error(
        `fibbers-weather: \`variant\` must be one of ${VARIANTS.join(", ")}`,
      );
    }
    this.config = config;
    this._feed.use(config.variant === "tile" ? ["daily", "hourly"] : ["daily"]);
  }

  /** On each hass push, (re)subscribe to the forecast feed for the current entity. */
  updated(changed: PropertyValues): void {
    if (changed.has("hass")) this._feed.sync(this.hass, this.config?.entity);
    if (this.hass) updateWindow(this.hass);
  }

  private _name(): string {
    const { name, entity } = this.config;
    return (
      name ||
      this.hass?.states[entity]?.attributes.friendly_name ||
      t(this.hass, "weather.default_name")
    );
  }

  private _open = (): void => {
    if (this.hass && !inEditor(this))
      openWeather(this.hass, this.config.entity);
  };

  // --- render helpers ------------------------------------------------

  private _renderCurrent(st: HassEntity, hl: unknown): TemplateResult {
    const a = st.attributes || {};
    return html`<span class="flex items-center gap-3">
      <fib-icon
        class="h-[44px] w-[44px] flex-none [--mdc-icon-size:44px] text-accent"
        icon=${iconFor(st.state)}
      ></fib-icon>
      <span class="min-w-0">
        <span class="${type.figure} block text-ink"
          >${round(a.temperature) ?? "—"}<span class="text-ink2">°</span></span
        >
        <span class="${type.small} block text-ink2 [overflow-wrap:anywhere]">
          ${conditionText(hl, st.state)}
        </span>
      </span>
      <span class="ml-auto flex min-w-0 items-center gap-1 text-right">
        <span
          class="${type.name} min-w-0 text-ink hyphens-auto [overflow-wrap:anywhere]"
          >${this._name()}</span
        >${arrow}
      </span>
    </span>`;
  }

  private _renderForecast(
    days: Forecast[],
    hl: unknown,
  ): TemplateResult | string {
    if (!days.length) return "";
    return html`<span
      class="${type.small} mt-3 grid grid-cols-[repeat(auto-fit,minmax(44px,1fr))] gap-1"
    >
      ${days.map(
        (f) =>
          html`<span
            class="flex flex-col items-center gap-1 rounded-[14px] bg-card2 px-0.5 py-2"
          >
            <span class="capitalize text-ink2"
              >${f.datetime ? dayName(f.datetime, langOf(hl)) : ""}</span
            >
            <fib-icon
              class="h-[24px] w-[24px] [--mdc-icon-size:24px] text-ink2"
              icon=${iconFor(f.condition)}
            ></fib-icon>
            <span class="font-semibold text-ink"
              >${
                round(f.temperature) != null ? `${round(f.temperature)}°` : ""
              }</span
            >
            <span class="text-ink2"
              >${round(f.templow) != null ? `${round(f.templow)}°` : ""}</span
            >
          </span>`,
      )}
    </span>`;
  }

  // "Rain until 22:00", "Dry today", or only the condition when the hours aren't known.
  private _outlook(st: HassEntity, hours: Forecast[], now: number): string {
    const hl = this.hass;
    const words = conditionText(hl, st.state);
    if (!hours.length) return words;
    const next = turn(st.state, hours);
    const until = (condition: string): string =>
      t(hl, "weather.until", {
        condition,
        time: timeOfDay(hl, next!.datetime as string),
      });
    if (isWet(st.state)) return next ? until(words) : words;
    return next && onDay(next.datetime as string, now, 0)
      ? until(t(hl, "weather.dry"))
      : t(hl, "weather.dry_today");
  }

  private _renderGraph(
    st: HassEntity,
    hours: Forecast[],
    now: number,
  ): TemplateResult | typeof nothing {
    const hl = this.hass;
    const series = [
      st.attributes.temperature,
      ...hours.map((f) => f.temperature),
    ]
      .map(Number)
      .filter(Number.isFinite);
    if (!hours.length || series.length < 2) return nothing;
    const { width, height } = GRAPH;
    const { line: stroke, area } = sparklinePaths(series, width, height);
    const tomorrow = [
      (this._feed.data.daily ?? []).find(
        (f) => f.datetime && onDay(f.datetime, now, 1),
      )?.temperature,
      Math.max(
        ...hours
          .filter((f) => onDay(f.datetime as string, now, 1))
          .map((f) => Number(f.temperature))
          .filter(Number.isFinite),
      ),
    ]
      .map(degrees)
      .find(Boolean);
    return html`<span class="mt-[10px] block">
      <svg
        viewBox="0 0 ${width} ${height}"
        preserveAspectRatio="none"
        class="block h-[48px] w-full text-blue"
        aria-hidden="true"
      >
        <path d=${area} style="fill:currentColor;opacity:0.16"></path>
        <path
          d=${stroke}
          style="fill:none;stroke:currentColor;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke"
        ></path>
      </svg>
      <span
        class="${type.caption} mt-[4px] flex justify-between gap-[8px] tabular-nums text-ink2"
      >
        <span>${t(hl, "weather.now")}</span>
        ${
          tomorrow
            ? html`<span>${t(hl, "alarm.tomorrow")} ${tomorrow}</span>`
            : nothing
        }
      </span>
    </span>`;
  }

  private _renderTile(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const gone = st.state === "unavailable";
    const now = Date.now();
    const hours = ahead(this._feed.data.hourly, now).slice(0, GRAPH.hours);
    const inner = html`<span
        class="${type.small} flex items-center justify-between gap-[8px] text-ink2"
      >
        <span class="flex min-w-0 items-center gap-[8px]">
          <fib-icon
            class="h-[20px] w-[20px] flex-none [--mdc-icon-size:20px]"
            icon=${pictureFor(gone ? undefined : st.state)}
          ></fib-icon>
          <span class="min-w-0 hyphens-auto [overflow-wrap:anywhere]"
            >${this._name()}</span
          >
        </span>
        ${gone ? nothing : arrow}
      </span>
      ${
        gone
          ? html`<span
              class="${type.small} mt-[8px] block font-semibold text-amber"
              >${t(hl, "common.offline")}</span
            >`
          : html`<b class="${type.figure} mt-[8px] block text-ink"
                >${degrees(st.attributes.temperature) || "—"}</b
              >
              <span
                class="${type.small} block text-ink2 hyphens-auto [overflow-wrap:anywhere]"
                >${this._outlook(st, hours, now)}</span
              >
              ${this._renderGraph(st, hours, now)}`
      }`;
    const look =
      "flex h-full w-full flex-col rounded-[20px] border border-line bg-card p-[14px] text-left";
    return gone
      ? html`<div class=${look}>${inner}</div>`
      : html`<button
          type="button"
          class="${look} cursor-pointer"
          @click=${this._open}
        >
          ${inner}
        </button>`;
  }

  /** Render current conditions plus the (up to `days`) forecast strip, or its name with the word when it isn't there. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const st = this.hass && this.hass.states[cfg.entity];
    if (this.hass && !st)
      return missing(hl, cfg.entity, "entity", this._name());
    if (!st) return html``;
    if (cfg.variant === "tile") return this._renderTile(st);
    if (st.state === "unavailable")
      return tile(
        line({
          name: this._name(),
          icon: iconFor(undefined),
          offline: t(hl, "common.offline"),
          onOpen: this._open,
        }),
      );

    const days = (this._feed.data.daily || []).slice(0, cfg.days || 5);
    return tile(
      html`<button
        type="button"
        class="block w-full cursor-pointer rounded-[10px] py-2 text-left"
        @click=${this._open}
      >
        ${this._renderCurrent(st, hl)}${this._renderForecast(days, hl)}
      </button>`,
    );
  }

  getCardSize(): number {
    return 2;
  }

  getGridOptions(): {
    columns: string | number;
    rows: string;
    min_columns?: number;
  } {
    return this.config?.variant === "tile"
      ? { columns: 6, rows: "auto", min_columns: 3 }
      : { columns: "full", rows: "auto" };
  }
}
