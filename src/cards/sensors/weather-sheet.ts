/* The body of the weather detail sheet (opened by fibbers-weather in the
 * shared sheet chrome). Shows the current conditions with feels-like / humidity / wind /
 * pressure / sun times, an hourly strip, and a multi-day list. Not a picker card —
 * defined here and imported for its side effect from fibbers-weather. */
import {
  LitElement,
  html,
  css,
  type TemplateResult,
  type PropertyValues,
} from "lit";
import { property, state } from "lit/decorators.js";
import { ref } from "lit/directives/ref.js";

import { registerElement } from "@core/register";
import { line, tile } from "@/foundation/row";
import { type } from "@/foundation/type";
import { t, langOf } from "@shared/i18n";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import { dragScroll } from "@shared/ui";
import type {
  HomeAssistant,
  HassEntity,
  LovelaceCard,
} from "@/types/home-assistant";
import "@shared/icon";

import type { WeatherConfig } from "./weather";
import {
  COND_ICON,
  iconFor,
  round,
  dayName,
  hourLabel,
  ForecastFeed,
  type Forecast,
} from "./weather-util";

/**
 * fibbers-weather-sheet — the weather detail sheet body (current metrics + hourly
 * strip + multi-day list). Shown in the window.
 */
@registerElement("fibbers-weather-sheet")
export class FibbersWeatherSheet extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  _theme = new ThemeController(this);

  @state() private config!: WeatherConfig;

  private _feed = new ForecastFeed(this, ["daily", "hourly"]);

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
      }
      /* Drag-scrollable hourly strip: no scrollbar, a grab cursor. */
      .hstrip {
        scrollbar-width: none;
        cursor: grab;
      }
      .hstrip::-webkit-scrollbar {
        display: none;
      }
    `,
  ];

  /** Store the config; throws when the `weather.*` `entity` is missing. */
  setConfig(config: WeatherConfig): void {
    if (!config || !config.entity) {
      throw new Error("fibbers-weather-sheet: `entity` is required");
    }
    this.config = config;
  }

  /** On each hass push, (re)subscribe to the daily + hourly forecast feeds. */
  updated(changed: PropertyValues): void {
    if (changed.has("hass")) this._feed.sync(this.hass, this.config?.entity);
  }

  // --- render helpers ------------------------------------------------

  private _metric(label: string, value: string): TemplateResult {
    return html`<div class="rounded-[14px] bg-card2 px-3 py-2">
      <div class="${type.small} text-ink2">${label}</div>
      <div class="${type.heading} text-ink">${value}</div>
    </div>`;
  }

  private _metrics(
    a: HassEntity["attributes"],
    hl: unknown,
    lang: string,
  ): TemplateResult[] {
    const out: TemplateResult[] = [];
    const add = (label: string, value: string | number | null | undefined) => {
      if (value != null && value !== "")
        out.push(this._metric(label, String(value)));
    };
    if (a.apparent_temperature != null)
      add(t(hl, "weather.feels_like"), `${round(a.apparent_temperature)}°`);
    if (a.humidity != null)
      add(t(hl, "weather.humidity"), `${round(a.humidity)}%`);
    if (a.wind_speed != null)
      add(
        t(hl, "weather.wind"),
        `${round(a.wind_speed)} ${a.wind_speed_unit || "km/h"}`,
      );
    if (a.pressure != null)
      add(
        t(hl, "weather.pressure"),
        `${round(a.pressure)} ${a.pressure_unit || "hPa"}`,
      );
    const sun = this.hass && this.hass.states["sun.sun"];
    if (sun) {
      add(
        t(hl, "weather.sunrise"),
        hourLabel(sun.attributes.next_rising, lang),
      );
      add(
        t(hl, "weather.sunset"),
        hourLabel(sun.attributes.next_setting, lang),
      );
    }
    return out;
  }

  private _renderCurrent(
    st: HassEntity,
    a: HassEntity["attributes"],
    hl: unknown,
  ): TemplateResult {
    return html`<div class="flex items-center gap-4">
      <fib-icon
        class="h-[56px] w-[56px] flex-none [--mdc-icon-size:56px] text-accent"
        icon=${iconFor(st.state)}
      ></fib-icon>
      <div>
        <div class="text-[40px] font-semibold leading-none text-ink">
          ${round(a.temperature) ?? "—"}<span class="text-ink2">°</span>
        </div>
        <div class="${type.body} text-ink2">
          ${
            COND_ICON[st.state]
              ? t(hl, `weather.conditions.${st.state}`)
              : st.state
          }
        </div>
      </div>
    </div>`;
  }

  private _sectionLabel(text: string): TemplateResult {
    return html`<h3 class="${type.heading} m-0 mb-1.5 text-ink">${text}</h3>`;
  }

  private _renderHourly(
    hours: Forecast[],
    hl: unknown,
    lang: string,
  ): TemplateResult {
    return html`<div>
      ${this._sectionLabel(t(hl, "weather.hourly"))}
      <div
        class="hstrip flex gap-2 overflow-x-auto pb-1"
        role="group"
        aria-label=${t(hl, "weather.hourly")}
        tabindex="0"
        ${ref((el) => el && dragScroll(el as HTMLElement))}
      >
        ${hours.map(
          (f) =>
            html`<div
              class="${type.small} flex min-w-[56px] flex-none flex-col items-center gap-1 whitespace-nowrap rounded-[14px] bg-card2 px-2 py-2"
            >
              <span class="text-ink2"
                >${f.datetime ? hourLabel(f.datetime, lang) : ""}</span
              >
              <fib-icon
                class="h-[24px] w-[24px] [--mdc-icon-size:24px] text-ink2"
                icon=${iconFor(f.condition)}
              ></fib-icon>
              <span class="font-semibold text-ink"
                >${round(f.temperature) != null ? `${round(f.temperature)}°` : ""}</span
              >
            </div>`,
        )}
      </div>
    </div>`;
  }

  private _renderDaily(
    days: Forecast[],
    hl: unknown,
    lang: string,
  ): TemplateResult {
    return html`<div>
      ${this._sectionLabel(t(hl, "weather.daily"))}
      <div class="flex flex-col">
        ${days.map(
          (f) =>
            html`<div
              class="${type.body} flex min-h-[48px] items-center gap-3 border-t border-line first:border-t-0"
            >
              <span class="min-w-[48px] font-semibold capitalize text-ink"
                >${f.datetime ? dayName(f.datetime, lang) : ""}</span
              >
              <fib-icon
                class="h-[24px] w-[24px] [--mdc-icon-size:24px] text-ink2"
                icon=${iconFor(f.condition)}
              ></fib-icon>
              <span class="ml-auto tabular-nums text-ink">
                <span class="font-semibold"
                  >${round(f.temperature) != null ? `${round(f.temperature)}°` : "—"}</span
                ><span class="text-ink2">
                  /
                  ${round(f.templow) != null ? `${round(f.templow)}°` : "—"}</span
                >
              </span>
            </div>`,
        )}
      </div>
    </div>`;
  }

  render(): TemplateResult {
    const cfg = this.config;
    if (!cfg) return html``;
    const hl = this.hass;
    const lang = langOf(hl);
    const st = this.hass && this.hass.states[cfg.entity];
    if (!st || st.state === "unavailable")
      return tile(
        line({
          name:
            cfg.name ||
            st?.attributes.friendly_name ||
            t(hl, "weather.default_name"),
          icon: iconFor(undefined),
          offline: t(hl, st ? "common.offline" : "common.not_available"),
        }),
      );
    const a = st.attributes || {};
    const metrics = this._metrics(a, hl, lang);
    const hourly = (this._feed.data.hourly || []).slice(0, 24);
    const daily = (this._feed.data.daily || []).slice(0, 7);
    return html`<div class="flex flex-col gap-4">
      ${this._renderCurrent(st, a, hl)}
      ${
        metrics.length
          ? html`<div class="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
              ${metrics}
            </div>`
          : ""
      }
      ${hourly.length ? this._renderHourly(hourly, hl, lang) : ""}
      ${daily.length ? this._renderDaily(daily, hl, lang) : ""}
    </div>`;
  }

  /** Sheet body — nominal size (it's rendered in the modal, not the grid). */
  getCardSize(): number {
    return 6;
  }
}
