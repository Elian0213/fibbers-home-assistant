/* Wake control over input_datetime/boolean/number helpers: big time (tap → more-info),
 * enable toggle, fade window, weekday chips. */
import { LitElement, html, css, type TemplateResult } from "lit";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { property, state } from "lit/decorators.js";

import { chip, chipRow } from "@/foundation/chip";
import { arrow, line, tile } from "@/foundation/row";
import { entityToggles, onOff } from "@/foundation/switch";
import { type } from "@/foundation/type";
import { t } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { addMinutes, clockTime } from "@shared/time";
import { moreInfo, pickEntity } from "@shared/util";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
  LovelaceCardConfig,
  LovelaceCardEditor,
} from "@/types/home-assistant";

const EDITOR_SCHEMA = [
  { name: "name", selector: { text: {} } },
  {
    name: "time",
    required: true,
    selector: { entity: { domain: "input_datetime" } },
  },
  { name: "enable", selector: { entity: { domain: "input_boolean" } } },
  { name: "duration", selector: { entity: { domain: "input_number" } } },
  // A list of day labels or { entity, name } toggles.
  { name: "days", selector: { object: {} } },
];

/** A weekday chip: a bare label, or an entity-backed toggle. */
type SchedulerDay = string | { entity: string; name: string };

interface SchedulerConfig extends LovelaceCardConfig {
  time: string;
  enable?: string;
  duration?: string;
  days?: SchedulerDay[];
  name?: string;
}

/**
 * fibbers-scheduler — wake control over input_datetime/boolean/number helpers:
 * big time (tap → more-info), enable toggle, fade window, weekday chips.
 */
@registerCard(
  "fibbers-scheduler",
  "Fibbers Scheduler",
  "Wake/alarm control driven by HA helpers.",
  { docs: "cards-inputs-controls-scheduler" },
)
export class FibbersScheduler extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: SchedulerConfig;

  private _toggles = entityToggles(this);

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(EDITOR_SCHEMA);
  }

  /** Seed config — a time (input_datetime) and enable (input_boolean) pulled from the dashboard, or placeholders. */
  static getStubConfig(
    _hass: HomeAssistant,
    entities: string[],
    entitiesFallback: string[],
  ): SchedulerConfig {
    return {
      type: "custom:fibbers-scheduler",
      name: "Alarm",
      time: pickEntity(
        "input_datetime",
        entities,
        entitiesFallback,
        "input_datetime.example",
      ),
      enable: pickEntity(
        "input_boolean",
        entities,
        entitiesFallback,
        "input_boolean.example",
      ),
    };
  }

  /** Validate + store the config; throws when the required `time` entity is missing. */
  setConfig(config: SchedulerConfig): void {
    if (!config || !config.time) {
      throw new Error(
        "fibbers-scheduler: `time` (an input_datetime) is required",
      );
    }
    this.config = config;
  }

  private _state(id: string | undefined): HassEntity | null {
    return id && this.hass ? this.hass.states[id] : null;
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const enSt = this._state(cfg.enable);
    const on = enSt ? enSt.state === "on" : true;
    const name = cfg.name || t(this.hass, "scheduler.default_name");
    return tile(
      html`${line({
        name,
        icon: "solar:alarm-bold-duotone",
        lit: on,
        control: cfg.enable
          ? onOff(this._toggles(cfg.enable, name))
          : undefined,
      })}
      ${this._renderTime(on)} ${this._renderDays()}`,
      { cls: "pb-4" },
    );
  }

  private _renderTime(on: boolean): TemplateResult {
    const cfg = this.config;
    const start = this._state(cfg.time)?.state;
    const time = clockTime(this.hass, start);
    const durSt = this._state(cfg.duration);
    const dur = durSt ? Number(durSt.state) : null;
    const windowEnd = dur ? clockTime(this.hass, addMinutes(start, dur)) : "";
    return html`<button
      type="button"
      class="flex min-h-[48px] w-full cursor-pointer flex-wrap items-center gap-x-2 rounded-[10px] text-left"
      @click=${() => moreInfo(this, cfg.time)}
    >
      <span
        class="text-[30px] font-semibold leading-none ${on ? "text-ink" : "text-ink2"}"
        >${time || "—"}</span
      >
      ${
        windowEnd
          ? html`<span class="${type.small} text-ink2"
              >→ ${windowEnd} ·
              ${t(this.hass, "scheduler.duration", { n: dur! })}</span
            >`
          : ""
      }
      ${arrow}
    </button>`;
  }

  private _renderDays(): TemplateResult | string {
    const { days } = this.config;
    if (!Array.isArray(days) || !days.length) return "";
    return html`<div class="mt-3">
      ${chipRow(
        days.map((d) =>
          typeof d === "string"
            ? chip({ label: d, on: true })
            : chip({
                label: d.name,
                on: this._state(d.entity)?.state === "on",
                onTap: () =>
                  this.hass?.callService("homeassistant", "toggle", {
                    entity_id: d.entity,
                  }),
              }),
        ),
      )}
    </div>`;
  }

  /** Two masonry rows tall — the big time needs the extra height. */
  getCardSize(): number {
    return 2;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
