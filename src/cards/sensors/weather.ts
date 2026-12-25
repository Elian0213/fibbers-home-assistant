// Current temp + condition and a short forecast strip from a `weather.*` entity.
import {
  LitElement,
  html,
  css,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { property, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { arrow, line, tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { updateWindow } from "@/foundation/window";
import { openCards } from "@/foundation/window-cards";
import { t, langOf } from "@shared/i18n";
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
  COND_ICON,
  iconFor,
  round,
  dayName,
  ForecastFeed,
  type Forecast,
} from "./weather-util";
import "@cards/sensors/weather-sheet"; // registers <fibbers-weather-sheet> for the modal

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
@registerCard(
  "fibbers-weather",
  "Fibbers Weather",
  "Current conditions and a short forecast.",
)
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

  /** Open the rich weather detail sheet (hourly + multi-day + current metrics). */
  private _open(): void {
    if (!this.hass || inEditor(this)) return;
    const cfg = this.config;
    openCards({
      heading: this._name(),
      cards: [{ ...cfg, type: "custom:fibbers-weather-sheet" }],
      hass: this.hass,
      entity: cfg.entity,
    });
  }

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
          ${COND_ICON[st.state] ? t(hl, `weather.conditions.${st.state}`) : st.state}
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

  /** Render current conditions plus the (up to `days`) forecast strip, or its name with the word when it isn't there. */
  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const st = this.hass && this.hass.states[cfg.entity];
    if (!st || st.state === "unavailable")
      return tile(
        line({
          name: this._name(),
          icon: iconFor(undefined),
          offline: t(hl, st ? "common.offline" : "common.not_available"),
          onOpen: st && (() => this._open()),
        }),
      );

    const days = (this._feed.data.daily || []).slice(0, cfg.days || 5);
    return tile(
      html`<button
        type="button"
        class="block w-full cursor-pointer rounded-[10px] py-2 text-left"
        aria-label=${this._name()}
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
