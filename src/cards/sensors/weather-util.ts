/* What the weather card and the weather window share: the forecasts, the icon of a condition and
 * small formatters. */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import { langOf, t } from "@shared/i18n";
import { weekdayShort } from "@shared/time";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

/** A single forecast entry from the weather/subscribe_forecast feed (daily or hourly). */
export interface Forecast {
  datetime?: string;
  condition?: string;
  temperature?: number;
  templow?: number;
  precipitation_probability?: number;
}

type ForecastType = "daily" | "hourly";

// The hours that came in last per entity, for the line of the window when it opens.
const known = new Map<string, Forecast[]>();

/** The hourly forecast of `entityId` when a card on the page already has it. */
export const knownHours = (entityId: string): Forecast[] | null =>
  known.get(entityId) ?? null;

/**
 * Live forecasts for one `weather.*` entity over weather/subscribe_forecast (what
 * HA's own weather card uses; the `forecast` attribute was removed in HA 2024.4).
 * Call `sync` on every hass update; it subscribes once per entity, re-subscribes
 * when the entity changes, asks again when nothing could be asked, and unsubscribes
 * when the host disconnects.
 */
export class ForecastFeed implements ReactiveController {
  /** Latest forecast per type; null until the first message. */
  data: Record<ForecastType, Forecast[] | null> = { daily: null, hourly: null };

  private host: ReactiveControllerHost & HTMLElement;

  private types: ForecastType[];

  private subFor: string | null = null;

  /** The entity `data` and `errors` are of. */
  private shown: string | null = null;

  private errors = new Set<ForecastType>();

  private run = 0;

  private unsubs: (() => void)[] = [];

  constructor(
    host: ReactiveControllerHost & HTMLElement,
    types: ForecastType[],
  ) {
    this.host = host;
    this.types = types;
    host.addController(this);
  }

  /** Still waiting for a kind of forecast. */
  get pending(): boolean {
    return this.types.some(
      (type) => this.data[type] === null && !this.errors.has(type),
    );
  }

  /** No kind of forecast could be asked. */
  get failed(): boolean {
    return this.types.every((type) => this.errors.has(type));
  }

  /** Ask for these kinds from the next `sync` on. */
  use(types: ForecastType[]): void {
    if (types.join() === this.types.join()) return;
    this.types = types;
    this.stop();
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
    if (this.shown !== entityId) {
      this.shown = entityId;
      this.data = { daily: null, hourly: null };
      this.errors.clear();
    }
    const { run } = this;
    this.types.forEach((type) => {
      conn
        .subscribeMessage(
          (msg: { forecast?: Forecast[] } | undefined) => {
            if (run !== this.run) return;
            const forecast = (msg && msg.forecast) || [];
            if (type === "hourly") known.set(entityId, forecast);
            this.errors.delete(type);
            this.data = { ...this.data, [type]: forecast };
            this.host.requestUpdate();
          },
          {
            type: "weather/subscribe_forecast",
            entity_id: entityId,
            forecast_type: type,
          },
        )
        .then((unsub) => {
          // Disconnected or switched before this resolved: drop it.
          if (!this.host.isConnected || run !== this.run) {
            unsub();
            return;
          }
          this.unsubs.push(unsub);
        })
        .catch(() => {
          if (run !== this.run) return;
          this.errors.add(type);
          // An entity without hourly forecasts fails for that kind only, and stays as it is.
          if (this.failed) this.subFor = null; // asks again at the next sync
          this.host.requestUpdate();
        });
    });
  }

  hostDisconnected(): void {
    this.stop();
  }

  /** Drop every subscription. */
  private stop(): void {
    this.run += 1;
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.subFor = null;
  }
}

/** Solar duotone icon per HA weather condition slug. */
const COND_ICON: Record<string, string> = {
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

/** "8°", or "" when it isn't a number. */
export const degrees = (n: unknown): string =>
  n == null || round(n) == null ? "" : `${round(n)}°`;

/** With a capital first. */
export const capital = (text: string, lang: string): string =>
  text ? text[0].toLocaleUpperCase(lang) + text.slice(1) : text;

/** Localised short weekday for a forecast datetime (trailing "." stripped); "" on a bad date. */
export const dayName = (iso: string, lang: string): string =>
  weekdayShort(iso, lang);

/** The words of a condition, or the condition itself when Home Assistant has a new one. */
export const conditionText = (hl: unknown, condition: string | undefined) =>
  COND_ICON[condition as string]
    ? t(hl, `weather.conditions.${condition}`)
    : (condition ?? "");

/** The time of day at `iso`, on the clock the user chose in Home Assistant; "" on a bad date. */
export const hourAt = (hl: unknown, iso: string): string => {
  const date = new Date(Date.parse(iso));
  if (Number.isNaN(date.getTime())) return "";
  const clock = (hl as HomeAssistant | undefined)?.locale?.time_format as
    string | undefined;
  return date.toLocaleTimeString(langOf(hl), {
    hour: "2-digit",
    minute: "2-digit",
    ...(clock === "24" ? { hourCycle: "h23" } : {}),
    ...(clock === "12" ? { hourCycle: "h12" } : {}),
  });
};

/** Localised weekday in full; "" on a bad date. */
export const dayLong = (iso: string, lang: string): string => {
  const date = new Date(Date.parse(iso));
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(lang || "en", { weekday: "long" });
};

const WET = new Set([
  "rainy",
  "pouring",
  "lightning-rainy",
  "snowy",
  "snowy-rainy",
  "hail",
]);

/** Whether something falls with this condition. */
export const isWet = (condition: string | undefined): boolean =>
  WET.has(condition as string);

/** The forecasts after `now`. */
export const ahead = (list: Forecast[] | null, now: number): Forecast[] =>
  (list ?? []).filter((f) => f.datetime && Date.parse(f.datetime) > now);

/** The first of `hours` where it gets dry when it's wet now, or wet when it's dry. */
export const turn = (
  condition: string,
  hours: Forecast[],
): Forecast | undefined =>
  hours.find((f) => isWet(f.condition) !== isWet(condition));

const dayOf = (time: number, plus = 0): number => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + plus);
  return date.getTime();
};

/** Whether `iso` is on the day `plus` days after `now`. */
export const onDay = (iso: string, now: number, plus: number): boolean =>
  dayOf(Date.parse(iso)) === dayOf(now, plus);

/** The days after today. */
export const daysAhead = (list: Forecast[] | null, now: number): Forecast[] =>
  (list ?? []).filter(
    (f) => f.datetime && dayOf(Date.parse(f.datetime)) > dayOf(now),
  );

/** Whether the sun is down at `iso`, as far as `sun.sun` knows. */
export const isDark = (
  sun: Pick<HassEntity, "state" | "attributes"> | undefined,
  iso: string | undefined,
): boolean => {
  if (!sun || !iso) return false;
  const time = Date.parse(iso);
  return (
    time < Date.parse(sun.attributes.next_rising) &&
    (sun.state === "below_horizon" ||
      time >= Date.parse(sun.attributes.next_setting))
  );
};

const PICTURE: Record<string, string> = {
  cloudy: "solar:clouds-bold-duotone",
  "clear-night": "solar:moon-stars-bold-duotone",
};

/** The icon of a condition in the tile and the window, with the moon at night. */
export const pictureFor = (
  condition: string | undefined,
  dark = false,
): string =>
  dark && condition === "partlycloudy"
    ? "solar:cloudy-moon-bold-duotone"
    : PICTURE[condition as string] || iconFor(condition);
