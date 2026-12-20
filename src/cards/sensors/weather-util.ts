/* ================================================================== *
 * weather-util — the bits shared by fibbers-weather (the tile) and its detail
 * sheet (fibbers-weather-sheet): the forecast subscription, the condition→icon
 * map and small formatters.
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import { clockTime, weekdayShort } from "@shared/time";
import type { HomeAssistant } from "@/types/home-assistant";

/** A single forecast entry from the weather/subscribe_forecast feed (daily or hourly). */
export interface Forecast {
  datetime?: string;
  condition?: string;
  temperature?: number;
  templow?: number;
}

type ForecastType = "daily" | "hourly";

/**
 * Live forecasts for one `weather.*` entity over weather/subscribe_forecast (what
 * HA's own weather card uses; the `forecast` attribute was removed in HA 2024.4).
 * Call `sync` on every hass update; it subscribes once per entity, re-subscribes
 * when the entity changes, retries after a failed subscribe, and unsubscribes when
 * the host disconnects.
 */
export class ForecastFeed implements ReactiveController {
  /** Latest forecast per type; null until the first message. */
  data: Record<ForecastType, Forecast[] | null> = { daily: null, hourly: null };

  private host: ReactiveControllerHost & HTMLElement;

  private types: ForecastType[];

  private subFor: string | null = null;

  private unsubs: (() => void)[] = [];

  constructor(
    host: ReactiveControllerHost & HTMLElement,
    types: ForecastType[],
  ) {
    this.host = host;
    this.types = types;
    host.addController(this);
  }

  /**
   * Subscribe to `entityId`'s forecasts unless already subscribed to it.
   * @param hass — the current hass
   * @param entityId — the weather entity
   */
  sync(hass: HomeAssistant | undefined, entityId: string | undefined): void {
    if (!entityId || this.subFor === entityId) return;
    const conn = hass && hass.connection;
    if (!conn || !conn.subscribeMessage) return;
    this.stop();
    this.subFor = entityId;
    this.data = { daily: null, hourly: null };
    this.types.forEach((type) => {
      conn
        .subscribeMessage(
          (msg: { forecast?: Forecast[] } | undefined) => {
            this.data = { ...this.data, [type]: (msg && msg.forecast) || [] };
            this.host.requestUpdate();
          },
          {
            type: "weather/subscribe_forecast",
            entity_id: entityId,
            forecast_type: type,
          },
        )
        .then((unsub) => {
          // Disconnected or switched entity before this resolved: drop it.
          if (!this.host.isConnected || this.subFor !== entityId) {
            unsub();
            return;
          }
          this.unsubs.push(unsub);
        })
        .catch(() => {
          if (this.subFor === entityId) this.subFor = null; // retry on the next hass update
        });
    });
  }

  /** Unsubscribe when the host leaves the DOM. */
  hostDisconnected(): void {
    this.stop();
  }

  /** Drop every subscription. */
  private stop(): void {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.subFor = null;
  }
}

/** Solar duotone icon per HA weather condition slug. */
export const COND_ICON: Record<string, string> = {
  "clear-night": "solar:moon-bold-duotone",
  sunny: "solar:sun-bold-duotone",
  partlycloudy: "solar:cloud-sun-bold-duotone",
  cloudy: "solar:cloud-bold-duotone",
  fog: "solar:cloud-bold-duotone",
  rainy: "solar:cloud-rain-bold-duotone",
  pouring: "solar:cloud-rain-bold-duotone",
  "lightning-rainy": "solar:cloud-rain-bold-duotone",
  lightning: "solar:cloud-rain-bold-duotone",
  snowy: "solar:cloud-bold-duotone",
  "snowy-rainy": "solar:cloud-rain-bold-duotone",
  hail: "solar:cloud-rain-bold-duotone",
  windy: "solar:cloud-bold-duotone",
  "windy-variant": "solar:cloud-bold-duotone",
  exceptional: "solar:cloud-bold-duotone",
};

/** Solar icon for an HA condition slug, with a cloud fallback for anything unmapped. */
export const iconFor = (c: string | undefined): string =>
  COND_ICON[c as string] || "solar:cloud-bold-duotone";

/** Round to a whole number, or null for a non-numeric input (so callers can show "—"). */
export const round = (n: unknown): number | null =>
  Number.isFinite(Number(n)) ? Math.round(Number(n)) : null;

/** Localised short weekday for a forecast datetime (trailing "." stripped); "" on a bad date. */
export const dayName = (iso: string, lang: string): string =>
  weekdayShort(iso, lang);

/** Localised HH:MM for an hourly-forecast / sun-time datetime; "" on a bad date. */
export const hourLabel = (iso: string, lang: string): string =>
  clockTime(iso, lang);
