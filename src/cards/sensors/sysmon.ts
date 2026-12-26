/* Host telemetry tiles (cpu/temp/disk/ram/…) + an optional history sparkline (`graph`
 * over `graph_hours`). */
import {
  LitElement,
  html,
  css,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { isNumericSensor, registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { HistoryController, sparklinePaths } from "@shared/history";
import { fmtNum, fmtState, friendlyName, isUnavail } from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

const EDITOR_SCHEMA = [
  { name: "title", selector: { text: {} } },
  {
    name: "metrics",
    selector: {
      object: {
        multiple: true,
        label_field: "label",
        fields: {
          entity: { label: "Entity", required: true, selector: { entity: {} } },
          label: { label: "Label", selector: { text: {} } },
          unit: { label: "Unit", selector: { text: {} } },
          icon: { label: "Icon", selector: { icon: {} } },
          decimals: {
            label: "Decimals",
            selector: { number: { min: 0, max: 4 } },
          },
        },
      },
    },
  },
  { name: "graph", selector: { entity: { domain: "sensor" } } },
  { name: "graph_hours", selector: { number: { min: 1, max: 168 } } },
];

/** A single telemetry metric in a `fibbers-sysmon` config. */
interface SysmonMetric {
  label?: string;
  entity: string;
  unit?: string;
  icon?: string;
  decimals?: number;
}

interface SysmonConfig extends LovelaceCardConfig {
  metrics: SysmonMetric[];
  title?: string;
  graph?: string;
  graph_hours?: number;
}

const W = 300;

/**
 * fibbers-sysmon — host telemetry tiles (cpu/temp/disk/ram/…) plus an optional
 * history sparkline (`graph` over `graph_hours`).
 */
@registerCard(
  "fibbers-sysmon",
  "Fibbers Sysmon",
  "Host telemetry tiles with an optional sparkline.",
  { docs: "cards-status-data-sysmon" },
)
export class FibbersSysmon extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: SysmonConfig;

  private _history = new HistoryController(this);

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ];

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  static getStubConfig(
    hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): SysmonConfig {
    const metrics = [...entities, ...entitiesFallback]
      .filter((id) => isNumericSensor(hass.states[id]))
      .slice(0, 2)
      .map((entity) => ({ label: friendlyName(hass.states[entity]), entity }));
    return {
      type: "custom:fibbers-sysmon",
      title: "System",
      metrics: metrics.length
        ? metrics
        : [{ label: "CPU", entity: "sensor.example" }],
    };
  }

  /** Validate + store the config, resetting fetch bookkeeping; throws on an empty `metrics` list so the editor surfaces it. */
  setConfig(config: SysmonConfig): void {
    if (!config || !Array.isArray(config.metrics) || !config.metrics.length) {
      throw new Error("fibbers-sysmon: `metrics` must be a non-empty list");
    }
    this.config = config;
    this._history.reset();
  }

  /** On each hass push, refresh the sparkline history (only when `graph` is set). */
  updated(changed: PropertyValues): void {
    if (changed.has("hass") && this.config.graph)
      this._history.fetch(
        this.hass,
        this.config.graph,
        this.config.graph_hours || 24,
      );
  }

  private _val(st: HassEntity | undefined, m: SysmonMetric) {
    const n = Number(st!.state);
    if (!Number.isFinite(n)) return { text: fmtState(this.hass, st), unit: "" };
    const unit =
      m.unit != null ? m.unit : st!.attributes.unit_of_measurement || "";
    return { text: fmtNum(this.hass, n, m.decimals), unit };
  }

  private _sparkline(): TemplateResult | string {
    const { series, settled } = this._history;
    if (!series || series.length < 2) {
      // A configured sparkline that hasn't loaded yet gets a skeleton (not a
      // collapsed gap); no `graph:` at all renders nothing.
      if (!this.config.graph || settled) return "";
      return html`<div
        class="mt-3 h-10 animate-pulse rounded-[6px] bg-card2"
      ></div>`;
    }
    const h = 40;
    const { line, area } = sparklinePaths(series, W, h);
    return html`<svg
      viewBox="0 0 ${W} ${h}"
      preserveAspectRatio="none"
      class="mt-3 block w-full text-blue"
      style="height:${h}px"
    >
      <path d=${area} style="fill:currentColor;opacity:.12"></path>
      <path
        d=${line}
        style="fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke"
      ></path>
    </svg>`;
  }

  private _renderMetric(m: SysmonMetric): TemplateResult {
    const st = this.hass && this.hass.states[m.entity];
    const gone = isUnavail(st);
    const v = gone ? null : this._val(st, m);
    return html`<div
      class="flex items-center gap-2.5 rounded-[14px] bg-card2 px-3 py-2"
    >
      <span class="flex flex-none text-ink2 @max-[360px]:hidden"
        ><fib-icon
          class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
          icon=${m.icon || "solar:widget-bold-duotone"}
        ></fib-icon
      ></span>
      <div class="min-w-0 hyphens-auto [overflow-wrap:anywhere]">
        <div
          class=${gone ? `${type.name} text-ink` : `${type.small} text-ink2`}
        >
          ${m.label || m.entity}
        </div>
        ${
          v
            ? html`<div class="${type.heading} tabular-nums text-ink">
                ${v.text}<span
                  class="${type.small} ml-0.5 font-semibold text-ink2"
                  >${v.unit}</span
                >
              </div>`
            : html`<div class="${type.small} font-semibold text-amber">
                ${t(this.hass, st ? "common.offline" : "common.not_available")}
              </div>`
        }
      </div>
    </div>`;
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    return tile(
      html`${
          cfg.title
            ? html`<h2
                class="${type.heading} m-0 mb-2.5 text-ink [overflow-wrap:anywhere]"
              >
                ${cfg.title}
              </h2>`
            : ""
        }
        <div class="grid grid-cols-2 gap-2">
          ${cfg.metrics.map((m) => this._renderMetric(m))}
        </div>
        ${this._sparkline()}`,
      { cls: "py-4" },
    );
  }

  getCardSize(): number {
    return 3;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
