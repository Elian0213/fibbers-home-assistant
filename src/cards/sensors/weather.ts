/* ================================================================== *
 * fibbers-weather — current temp + condition and a short forecast strip from a
 * `weather.*` entity.
 * ================================================================== */
import {
  LitElement,
  html,
  css,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t, langOf } from "@shared/i18n";
import { cardShell, unavailNotice } from "@shared/shells";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { pickEntity } from "@shared/util";
import { pressable, sectionLabelCls } from "@shared/variants";

import { openModal } from "@core/body-sheet";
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
  COND_ICON,
  iconFor,
  round,
  dayName,
  ForecastFeed,
  type Forecast,
} from "./weather-util";
import "@cards/sensors/weather-sheet"; // registers <fibbers-weather-sheet> for the modal

/** YAML/editor config accepted by `fibbers-weather`. */
export interface WeatherConfig extends LovelaceCardConfig {
  entity: string;
  name?: string;
  days?: number;
}

// ha-form schema for the visual editor. Unlisted keys pass through untouched —
// a YAML config round-trips.
const EDITOR_SCHEMA = [
  {
    name: "entity",
    selector: { entity: { domain: "weather" } },
    required: true,
  },
  { name: "name", selector: { text: {} } },
  { name: "days", selector: { number: { min: 1, max: 10, mode: "box" } } },
];

/**
 * fibbers-weather — current temp + condition and a short forecast strip from a
 * `weather.*` entity; tap for the detail sheet.
 */
@customElement("fibbers-weather")
export class FibbersWeather extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: WeatherConfig;

  private _feed = new ForecastFeed(this, ["daily"]);

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
    `,
  ];

  /** Seed config for the card picker — picks a real weather entity if one exists. */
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
    this.config = config;
  }

  /** On each hass push, (re)subscribe to the forecast feed for the current entity. */
  updated(changed: PropertyValues): void {
    if (changed.has("hass")) this._feed.sync(this.hass, this.config?.entity);
  }

  /** Open the rich weather detail sheet (hourly + multi-day + current metrics). */
  private _open(): void {
    if (!this.hass || inEditor(this)) return;
    const cfg = this.config;
    const st = this.hass.states[cfg.entity];
    const name =
      cfg.name ||
      (st && st.attributes.friendly_name) ||
      t(this.hass, "weather.default_name");
    openModal({
      title: name,
      icon: iconFor(st && st.state),
      cards: [{ ...cfg, type: "custom:fibbers-weather-sheet" }],
      hass: this.hass,
      entityId: cfg.entity,
      wide: false,
    });
  }

  // --- render helpers ------------------------------------------------

  private _renderCurrent(st: HassEntity, hl: unknown): TemplateResult {
    const cfg = this.config;
    const a = st.attributes || {};
    return html`<div class="flex items-center gap-3">
      <div class="flex h-[42px] w-[42px] flex-none items-center justify-center">
        <fib-icon
          class="h-[34px] w-[34px] [--mdc-icon-size:34px] text-accent"
          icon=${iconFor(st.state)}
        ></fib-icon>
      </div>
      <div>
        <div class="text-[26px] font-semibold leading-none text-ink">
          ${round(a.temperature) ?? "—"}<span
            class="text-[14px] font-medium text-ink2"
            >°</span
          >
        </div>
        <div class="text-[12px] text-ink2">
          ${COND_ICON[st.state] ? t(hl, `weather.conditions.${st.state}`) : st.state}
        </div>
      </div>
      <div class="ml-auto text-right">
        <span class="${sectionLabelCls({ tracking: "tight" })}"
          >${cfg.name || a.friendly_name || t(hl, "weather.default_name")}</span
        >
      </div>
    </div>`;
  }

  private _renderForecast(
    days: Forecast[],
    hl: unknown,
  ): TemplateResult | string {
    if (!days.length) return "";
    return html`<div class="mt-3 grid auto-cols-fr grid-flow-col gap-1">
      ${days.map(
        (f) =>
          html`<div
            class="flex flex-col items-center gap-1 rounded-[10px] bg-card2 px-0.5 py-2"
          >
            <span class="text-[10px] capitalize text-muted"
              >${f.datetime ? dayName(f.datetime, langOf(hl)) : ""}</span
            >
            <fib-icon
              class="h-[18px] w-[18px] [--mdc-icon-size:18px] text-ink2"
              icon=${iconFor(f.condition)}
            ></fib-icon>
            <span class="text-[11.5px] font-semibold text-ink"
              >${
                round(f.temperature) != null ? `${round(f.temperature)}°` : ""
              }</span
            >
            <span class="text-[10px] text-muted"
              >${round(f.templow) != null ? `${round(f.templow)}°` : ""}</span
            >
          </div>`,
      )}
    </div>`;
  }

  /** Render current conditions plus the (up to `days`) forecast strip; a placeholder line until the entity exists. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const st = this.hass && this.hass.states[cfg.entity];
    if (!st) return unavailNotice(hl);

    const days = (this._feed.data.daily || []).slice(0, cfg.days || 5);
    return cardShell(
      html`<button
        type="button"
        class="block w-full text-left ${pressable({ hover: "tint" })}"
        aria-label=${
          cfg.name ||
          st.attributes.friendly_name ||
          t(hl, "weather.default_name")
        }
        @click=${() => this._open()}
      >
        ${this._renderCurrent(st, hl)}${this._renderForecast(days, hl)}
      </button>`,
    );
  }

  getCardSize(): number {
    return 2;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
