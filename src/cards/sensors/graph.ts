/* Single-entity history sparkline with min/max labels. History is fetched over the last
 * `hours`; a literal `data: [numbers]` overrides it. `variant: tile` is the half-column tile
 * of the last 24 hours. A tap opens the Temperature window. */
import {
  LitElement,
  html,
  css,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { property, state } from "lit/decorators.js";

import {
  isNumericSensor,
  pickWhere,
  withTile,
  registerCard,
} from "@core/register";
import { formEditor } from "@core/editor";
import { arrow, tile } from "@/foundation/row";
import { missing } from "@/foundation/states";
import { type } from "@/foundation/type";
import { updateWindow } from "@/foundation/window";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import {
  HistoryController,
  lowestBetween,
  reading,
  timePaths,
} from "@shared/history";
import "@shared/icon";
import { fmtNum, friendlyName, isUnavail } from "@shared/util";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { openTemperature } from "./temperature-window";

interface GraphConfig extends LovelaceCardConfig {
  entity?: string;
  variant?: "tile";
  data?: number[];
  name?: string;
  icon?: string;
  hours?: number;
  color?: string;
  unit?: string;
  height?: number;
  decimals?: number;
  fill?: boolean;
  show_stats?: boolean;
}

const COLORS = ["accent", "amber", "blue", "green", "red"];
/* Full class strings so Tailwind's scanner emits every one — a dynamic
   `text-${color}` would purge the colours not used literally elsewhere. */
const STROKE: Record<string, string> = {
  accent: "text-accent",
  amber: "text-amber",
  blue: "text-blue",
  green: "text-green",
  red: "text-red",
};
const W = 300;
const VARIANTS = ["tile"];
const TILE_HOURS = 24;
const TILE_HEIGHT = 48;
const NIGHT_HOURS = 8;

// ha-form schema for the visual editor. Unlisted keys (data, height, grid
// options) pass through untouched — a YAML config round-trips.
const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: {} } },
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
  { name: "icon", selector: { icon: {} } },
  { name: "hours", selector: { number: { min: 1, max: 168, mode: "box" } } },
  { name: "decimals", selector: { number: { min: 0, max: 4, mode: "box" } } },
  {
    name: "color",
    selector: {
      select: {
        mode: "dropdown",
        options: COLORS.map((c) => ({ value: c, label: c })),
      },
    },
  },
  { name: "unit", selector: { text: {} } },
  { name: "show_stats", selector: { boolean: {} } },
  { name: "fill", selector: { boolean: {} } },
];

/**
 * fibbers-graph — single-entity history sparkline with min/max labels. History
 * is fetched over the last `hours`; a literal `data: [numbers]` overrides it.
 */
@registerCard(
  "fibbers-graph",
  "Fibbers Graph",
  "Single-entity sparkline of recent history.",
  {
    docs: "cards-status-data-graph",
    suggest: (hass, id) =>
      isNumericSensor(hass.states[id], "temperature", "humidity")
        ? withTile({ entity: id })
        : null,
  },
)
export class FibbersGraph extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: GraphConfig;

  private _history = new HistoryController(this);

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

  /** Seed config for the card picker — picks a real sensor if one exists, defaults to 24h. */
  static getStubConfig(
    hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): GraphConfig {
    const entity =
      pickWhere(hass, entities, entitiesFallback, (st) =>
        isNumericSensor(st, "temperature", "humidity"),
      ) ?? pickWhere(hass, entities, entitiesFallback, isNumericSensor);
    return {
      type: "custom:fibbers-graph",
      ...(entity
        ? { entity, hours: 24 }
        : {
            name: "Temperature",
            unit: "°C",
            data: [20.4, 20.1, 19.8, 19.6, 20.2, 21, 21.4, 21.1],
          }),
    };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Validate + store the config, resetting fetch bookkeeping; throws on a missing source or bad `color` so the editor surfaces it. */
  setConfig(config: GraphConfig): void {
    if (!config || (!config.entity && !Array.isArray(config.data))) {
      throw new Error("fibbers-graph: `entity` or `data` is required");
    }
    if (config.color != null && !COLORS.includes(config.color)) {
      throw new Error(
        `fibbers-graph: \`color\` must be one of ${COLORS.join(", ")}`,
      );
    }
    if (config.variant != null && !VARIANTS.includes(config.variant)) {
      throw new Error(
        `fibbers-graph: \`variant\` must be one of ${VARIANTS.join(", ")}`,
      );
    }
    this.config = config;
    this._history.reset(
      Array.isArray(config.data)
        ? config.data.map(Number).filter(Number.isFinite)
        : null,
    );
  }

  /** On each hass push, refresh the history series (skipped for literal `data:`). */
  updated(changed: PropertyValues): void {
    if (changed.has("hass") && this.hass) updateWindow(this.hass);
    if (changed.has("hass") && this.config.entity && !this.config.data)
      this._history.fetch(this.hass, this.config.entity, this._hours());
  }

  private _hours(): number {
    return this.config.variant === "tile"
      ? TILE_HOURS
      : this.config.hours || 24;
  }

  private _name(): string {
    const { entity = "", name } = this.config;
    return name || friendlyName(this.hass?.states[entity], entity);
  }

  private _open = (): void => {
    const { entity, name } = this.config;
    if (this.hass && entity) openTemperature(this.hass, entity, name);
  };

  private _current(): number | null {
    const st =
      this.config.entity && this.hass && this.hass.states[this.config.entity];
    if (st && !isUnavail(st)) {
      const n = Number(st.state);
      if (Number.isFinite(n)) return n;
    }
    const { series } = this._history;
    return series && series.length ? series[series.length - 1] : null;
  }

  private _unit(): string {
    if (this.config.unit != null) return this.config.unit;
    const st =
      this.config.entity && this.hass && this.hass.states[this.config.entity];
    return (st && st.attributes.unit_of_measurement) || "";
  }

  // --- render helpers ------------------------------------------------

  /** The word for it when the entity isn't there. */
  private _gone(): string {
    const { entity, data } = this.config;
    if (!entity || data || !this.hass) return "";
    const st = this.hass.states[entity];
    if (!isUnavail(st)) return "";
    return t(this.hass, st ? "common.offline" : "common.not_available");
  }

  private _renderHeader(name: string): TemplateResult {
    const cfg = this.config;
    const now = this._current();
    const gone = this._gone();
    return html`<span
      class="mb-2 flex flex-wrap items-baseline justify-between gap-x-3"
    >
      <span
        class="min-w-0 hyphens-auto [overflow-wrap:anywhere] ${
          gone ? `${type.name} text-ink` : `${type.small} text-ink2`
        }"
        >${name}</span
      >
      ${
        gone
          ? html`<span class="${type.small} font-semibold text-amber"
              >${gone}</span
            >`
          : html`<span class="${type.figure} text-ink">
              ${now != null ? fmtNum(this.hass, now, cfg.decimals) : "—"}<span
                class="${type.small} ml-1 font-semibold text-ink2"
                >${this._unit()}</span
              >
            </span>`
      }
    </span>`;
  }

  private _renderBody(h: number, width = 2, shade = 0.12): TemplateResult {
    const cfg = this.config;
    const { points, series, settled } = this._history;
    if (!points || !series || series.length < 2) {
      const hl = this.hass;
      // Skeleton until a fetch settles, so a slow recorder doesn't flash
      // "no history" on a cold load.
      return settled
        ? html`<span
            class="${type.small} flex items-center text-ink2"
            style="height:${h}px"
          >
            ${t(hl, "graph.no_history")}
          </span>`
        : html`<span
            class="block animate-pulse rounded-[6px] bg-card2"
            style="height:${h}px"
          ></span>`;
    }
    const to = Date.now();
    const { line, area } = timePaths(
      points,
      W,
      h,
      cfg.data ? {} : { from: to - this._hours() * 3600e3, to },
    );
    const colorCls = STROKE[cfg.color || "accent"] || "text-accent";
    return html`<svg
      viewBox="0 0 ${W} ${h}"
      preserveAspectRatio="none"
      class="block w-full ${colorCls}"
      style="height:${h}px;overflow:visible"
      aria-hidden="true"
    >
      <path
        d=${area}
        style="fill:currentColor;opacity:${cfg.fill === false ? 0 : shade}"
      ></path>
      <path
        d=${line}
        style="fill:none;stroke:currentColor;stroke-width:${width};stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke"
      ></path>
    </svg>`;
  }

  private _renderStats(): TemplateResult | string {
    const cfg = this.config;
    const { series } = this._history;
    if (!cfg.show_stats || !series || series.length < 2) return "";
    return html`<span
      class="${type.caption} mt-1.5 flex flex-wrap justify-between gap-x-3 text-ink2"
    >
      <span>min ${fmtNum(this.hass, Math.min(...series), cfg.decimals)}</span>
      <span>max ${fmtNum(this.hass, Math.max(...series), cfg.decimals)}</span>
    </span>`;
  }

  /** The lowest of last night, 00:00 to 08:00, in words. */
  private _lastNight(): string {
    const { points } = this._history;
    const midnight = new Date().setHours(0, 0, 0, 0);
    const lowest =
      points &&
      lowestBetween(
        points,
        midnight,
        Math.min(Date.now(), midnight + NIGHT_HOURS * 3600e3),
      );
    return lowest == null
      ? ""
      : t(this.hass, "sensor.last_night", {
          value: reading(this.hass, lowest, this._unit(), this.config.decimals),
        });
  }

  private _renderTile(): TemplateResult {
    const cfg = this.config;
    const st = cfg.entity && this.hass?.states[cfg.entity];
    if (cfg.entity && this.hass && !st)
      return missing(this.hass, cfg.entity, "entity", this._name());
    const now = this._current();
    const gone = this._gone();
    const night = this._lastNight();
    const icon =
      cfg.icon ||
      (st && st.attributes.icon) ||
      (st && st.attributes.device_class === "temperature"
        ? "solar:temperature-bold-duotone"
        : "solar:graph-up-bold-duotone");
    const inner = html`<span
        class="${type.small} flex items-center justify-between gap-[8px] text-ink2"
      >
        <span class="flex min-w-0 items-center gap-[8px]">
          <fib-icon
            class="h-[20px] w-[20px] flex-none [--mdc-icon-size:20px]"
            icon=${icon}
          ></fib-icon>
          <span class="min-w-0 hyphens-auto [overflow-wrap:anywhere]"
            >${this._name()}</span
          >
        </span>
        ${cfg.entity ? arrow : ""}
      </span>
      ${
        gone
          ? html`<span
              class="${type.small} mt-[8px] block font-semibold text-amber"
              >${gone}</span
            >`
          : html`<b class="${type.figure} mt-[8px] block text-ink"
                >${
                  now != null
                    ? reading(this.hass, now, this._unit(), cfg.decimals)
                    : "—"
                }</b
              >
              ${
                night
                  ? html`<span class="${type.small} block text-ink2"
                      >${night}</span
                    >`
                  : ""
              }
              <span class="mt-[10px] block">
                ${this._renderBody(TILE_HEIGHT, 2.5, 0.16)}
                ${
                  cfg.data || (this._history.series?.length ?? 0) < 2
                    ? ""
                    : html`<span
                        class="${type.caption} mt-[4px] flex justify-between gap-[8px] text-ink2"
                      >
                        <span>${t(this.hass, "sensor.ago_24h")}</span>
                        <span>${t(this.hass, "sensor.now")}</span>
                      </span>`
                }
              </span>`
      }`;
    const look =
      "flex h-full w-full flex-col rounded-[20px] border border-line bg-card p-[14px] text-left";
    return cfg.entity
      ? html`<button
          type="button"
          class="${look} cursor-pointer"
          @click=${this._open}
        >
          ${inner}
        </button>`
      : html`<div class=${look}>${inner}</div>`;
  }

  /** Render the sparkline (or a loading skeleton / no-history line) plus header and optional min/max. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    if (cfg.variant === "tile") return this._renderTile();
    const h = cfg.height || 46;
    const inner = html`${this._renderHeader(this._name())}${this._renderBody(h)}${this._renderStats()}`;
    const st = cfg.entity && this.hass?.states[cfg.entity];
    return tile(
      st
        ? html`<button
            type="button"
            class="block w-full cursor-pointer text-left"
            @click=${this._open}
          >
            ${inner}
          </button>`
        : inner,
      { cls: "pb-3 pt-2" },
    );
  }

  getCardSize(): number {
    return 2;
  }

  getGridOptions(): { columns: number; rows: string; min_columns: number } {
    return { columns: 6, rows: "auto", min_columns: 3 };
  }
}
