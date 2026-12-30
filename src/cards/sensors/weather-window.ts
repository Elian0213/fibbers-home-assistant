/* The Weather window: the next hours, the next days, wind and the sun. */
import { html, nothing, type PropertyValues, type TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { line, tile } from "@/foundation/row";
import { missing, status } from "@/foundation/status";
import { type } from "@/foundation/type";
import { openBody, WindowBody } from "@/foundation/window-body";
import { t, langOf } from "@shared/i18n";
import { timeOfDay } from "@shared/time";
import type { HomeAssistant, HassEntity } from "@/types/home-assistant";
import "@shared/icon";

import {
  ahead,
  capital,
  conditionText,
  degrees,
  dayLong,
  daysAhead,
  ForecastFeed,
  iconFor,
  isDark,
  isWet,
  knownHours,
  onDay,
  pictureFor,
  round,
  turn,
  type Forecast,
} from "./weather-util";

interface WeatherWindowConfig {
  entity: string;
}

const HOUR = 3600e3;
const WITH_CHANCE =
  "grid-cols-[minmax(0,1fr)_28px_56px_88px] max-[359px]:grid-cols-[minmax(0,1fr)_24px_44px_72px]";
const WITHOUT_CHANCE = "grid-cols-[minmax(0,1fr)_28px_88px]";

const percent = (n: unknown): string =>
  n == null || round(n) == null ? "" : `${round(n)}%`;

const heading = (hass: HomeAssistant, st: HassEntity): string => {
  const now = degrees(st.attributes.temperature);
  const words = conditionText(hass, st.state);
  return now
    ? `${now} ${t(hass, "common.and")} ${words.toLocaleLowerCase(langOf(hass))}`
    : words;
};

// "Feels like 5°, dry after 22:00": each part only when it's known.
const outlook = (
  hass: HomeAssistant,
  st: HassEntity,
  hours: Forecast[] | null,
): string | undefined => {
  const lang = langOf(hass);
  const parts: string[] = [];
  const feels = degrees(st.attributes.apparent_temperature);
  if (feels) parts.push(t(hass, "weather.feels", { value: feels }));
  const next = turn(st.state, ahead(hours, Date.now()));
  if (next?.datetime) {
    const time = timeOfDay(hass, next.datetime);
    parts.push(
      isWet(st.state)
        ? t(hass, "weather.dry_after", { time })
        : t(hass, "weather.from", {
            condition: conditionText(hass, next.condition).toLocaleLowerCase(
              lang,
            ),
            time,
          }),
    );
  }
  return capital(parts.join(", "), lang) || undefined;
};

const picture = (
  hass: HomeAssistant,
  condition: string | undefined,
  size: string,
  dark = false,
): TemplateResult =>
  html`<span class="flex justify-center text-muted">
    <fib-icon class=${size} icon=${pictureFor(condition, dark)}></fib-icon>
    <span class="sr-only">${conditionText(hass, condition)}</span>
  </span>`;

const title = (text: string, side?: string): TemplateResult =>
  html`<div class="flex flex-wrap items-baseline justify-between gap-x-3 pb-2">
    <h3 class="${type.name} m-0 text-ink">${text}</h3>
    ${side ? html`<span class="${type.small} text-muted">${side}</span>` : nothing}
  </div>`;

/** fibbers-weather-window — what the Weather window shows. */
@registerElement("fibbers-weather-window")
export class FibbersWeatherWindow extends WindowBody<WeatherWindowConfig> {
  private _feed = new ForecastFeed(this, ["daily", "hourly"]);

  updated(changed: PropertyValues): void {
    if (changed.has("hass")) this._feed.sync(this.hass, this.config?.entity);
  }

  private _hours(hass: HomeAssistant, st: HassEntity): unknown {
    const now = Date.now();
    const all = this._feed.data.hourly ?? [];
    const next = ahead(all, now).slice(0, 4);
    if (!next.length) return nothing;
    const sun = hass.states["sun.sun"];
    const lang = langOf(hass);
    const current = all.find((f) => {
      const time = f.datetime ? Date.parse(f.datetime) : NaN;
      return time <= now && time > now - HOUR;
    });
    const columns = [
      {
        label: capital(t(hass, "weather.now"), lang),
        condition: st.state,
        dark: false,
        temperature: st.attributes.temperature,
        chance: current?.precipitation_probability,
      },
      ...next.map((f) => ({
        label: timeOfDay(hass, f.datetime as string, { short: true }),
        condition: f.condition,
        dark: isDark(sun, f.datetime),
        temperature: f.temperature,
        chance: f.precipitation_probability,
      })),
    ];
    const chances = columns.some((c) => percent(c.chance));
    return html`<section>
      ${title(
        t(hass, "weather.next_hours"),
        chances ? t(hass, "weather.chance_of_rain") : undefined,
      )}
      <ol class="m-0 grid list-none grid-cols-5 gap-1.5 p-0">
        ${columns.map(
          (c) =>
            html`<li class="min-w-0 rounded-box bg-card2 py-2.5 text-center">
              <span class="${type.small} block tabular-nums text-muted"
                >${c.label}</span
              >
              <span class="my-1.5 block"
                >${picture(
                  hass,
                  c.condition,
                  "h-[26px] w-[26px] [--mdc-icon-size:26px]",
                  c.dark,
                )}</span
              >
              <span class="${type.name} block tabular-nums text-ink"
                >${degrees(c.temperature)}</span
              >
              ${
                chances
                  ? html`<span
                      class="${type.small} block min-h-[20px] tabular-nums text-muted"
                      >${percent(c.chance)}</span
                    >`
                  : nothing
              }
            </li>`,
        )}
      </ol>
    </section>`;
  }

  private _days(hass: HomeAssistant): unknown {
    const now = Date.now();
    const days = daysAhead(this._feed.data.daily, now).slice(0, 7);
    if (!days.length) return nothing;
    const lang = langOf(hass);
    const chances = days.some((f) => percent(f.precipitation_probability));
    return html`<section>
      ${title(t(hass, "weather.daily"))}
      <ul class="m-0 list-none p-0">
        ${days.map((f) => {
          const iso = f.datetime as string;
          return html`<li
            class="grid min-h-[52px] items-center gap-3 border-t border-line ${
              chances ? WITH_CHANCE : WITHOUT_CHANCE
            }"
          >
            <span class="${type.name} min-w-0 text-ink [overflow-wrap:anywhere]"
              >${capital(
                onDay(iso, now, 1)
                  ? t(hass, "alarm.tomorrow")
                  : dayLong(iso, lang),
                lang,
              )}</span
            >
            ${picture(hass, f.condition, "h-[24px] w-[24px] [--mdc-icon-size:24px]")}
            ${
              chances
                ? html`<span
                    class="${type.small} text-right tabular-nums text-muted"
                    >${percent(f.precipitation_probability)}</span
                  >`
                : nothing
            }
            <span class="text-right tabular-nums">
              <b class="${type.name} text-ink">${degrees(f.temperature)}</b>
              <span class="${type.small} text-muted"
                >${degrees(f.templow)}</span
              >
            </span>
          </li>`;
        })}
      </ul>
    </section>`;
  }

  private _more(hass: HomeAssistant, st: HassEntity): unknown {
    const a = st.attributes;
    const sun = hass.states["sun.sun"];
    const boxes: [string, string][] = [];
    if (round(a.wind_speed) != null)
      boxes.push([
        t(hass, "weather.wind"),
        `${round(a.wind_speed)} ${a.wind_speed_unit || "km/h"}`,
      ]);
    if (sun)
      boxes.push(
        [
          t(hass, "weather.sun_up"),
          timeOfDay(hass, sun.attributes.next_rising),
        ],
        [
          t(hass, "weather.sun_down"),
          timeOfDay(hass, sun.attributes.next_setting),
        ],
      );
    const known = boxes.filter(([, value]) => value);
    if (!known.length) return nothing;
    return html`<section>
      ${title(t(hass, "weather.more"))}
      <dl class="m-0 grid grid-cols-3 gap-2">
        ${known.map(
          ([label, value]) =>
            html`<div class="min-w-0 rounded-box bg-card2 p-3">
              <dt class="${type.small} text-muted [overflow-wrap:anywhere]">
                ${label}
              </dt>
              <dd
                class="${type.heading} m-0 whitespace-nowrap tabular-nums text-ink max-[359px]:text-body"
              >
                ${value}
              </dd>
            </div>`,
        )}
      </dl>
    </section>`;
  }

  protected content(): unknown {
    const { hass } = this;
    const id = this.config.entity;
    if (!hass) return nothing;
    const st = hass.states[id];
    if (!st) return missing(hass, id, "entity");
    if (st.state === "unavailable")
      return tile(
        line({
          name: st.attributes.friendly_name || t(hass, "weather.default_name"),
          icon: iconFor(undefined),
          offline: t(hass, "common.offline"),
        }),
      );
    const feed = this._feed;
    if (feed.failed)
      return status(hass, {
        kind: "error",
        title: t(hass, "weather.failed"),
        action: { run: () => feed.retry(this.hass, id) },
        within: true,
      });
    if (feed.pending) return status(hass, { kind: "loading", within: true });
    const hours = this._hours(hass, st);
    const days = this._days(hass);
    return [
      hours === nothing && days === nothing
        ? status(hass, {
            kind: "empty",
            title: t(hass, "weather.no_forecast"),
            within: true,
          })
        : [hours, days],
      this._more(hass, st),
    ];
  }
}

/** Open the Weather window of `entityId`. */
export function openWeather(hass: HomeAssistant, entityId: string): void {
  const live = (now: HomeAssistant): HassEntity | undefined => {
    const st = now.states[entityId];
    return st && st.state !== "unavailable" ? st : undefined;
  };
  openBody<WeatherWindowConfig>(
    "fibbers-weather-window",
    { entity: entityId },
    {
      heading: (now) => {
        const st = live(now);
        return st
          ? heading(now, st)
          : now.states[entityId]?.attributes.friendly_name ||
              t(now, "weather.default_name");
      },
      line: (now) => {
        const st = live(now);
        return st ? outlook(now, st, knownHours(entityId)) : undefined;
      },
      hass,
      entity: entityId,
    },
  );
}
