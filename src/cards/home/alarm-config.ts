/* The options of an alarm, and the alarm in words: for its row and its window. */
import { langOf, t } from "@shared/i18n";
import { clockTime, weekdayShort } from "@shared/time";
import { isUnavail } from "@shared/util";
import type { HomeAssistant, LovelaceCardConfig } from "@/types/home-assistant";

import { dayModeToWeekdays, nextAlarm } from "./next-occurrence";

export interface AlarmConfig extends LovelaceCardConfig {
  /** input_datetime (time-only) — the alarm time. The only required key. */
  time: string;
  enable?: string; // input_boolean master on/off
  light_enable?: string; // input_boolean, wake light on/off
  light_start?: string; // input_datetime, derived, read-only
  duration?: string; // input_number, fade minutes
  brightness?: string; // input_number, end %
  days?: string; // input_select, day mode
  radio_enable?: string; // input_boolean, wake radio on/off
  station?: string; // input_select, radio station
  volume?: string; // input_number, wake volume
  status?: string; // input_text | sensor, last-run status
  lights?: string[]; // explicit wake-light list
  lights_label?: string; // resolve wake lights from an HA label
  config_path?: string; // navigation path for "full configuration"
  name?: string;
  icon?: string;
}

/** The first letter as a capital, for a text that starts a line. */
const capital = (text: string): string =>
  text.charAt(0).toLocaleUpperCase() + text.slice(1);

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** The alarm in words: for the row, and for the line under the title of its window. */
export function alarmTexts(
  hass: HomeAssistant | undefined,
  config: AlarmConfig,
  now = new Date(),
): { on: boolean; time: string; second: string; line: string } {
  const state = (id?: string): string | undefined =>
    id ? hass?.states[id]?.state : undefined;
  const on = config.enable ? state(config.enable) === "on" : true;
  const time = clockTime(hass, state(config.time));
  // Without a helper for the days it goes off every day.
  const mode = state(config.days);
  const next = nextAlarm(
    now,
    state(config.time),
    config.days ? dayModeToWeekdays(mode) : EVERY_DAY,
  );
  let when = "";
  if (next.when === "later" && next.date)
    when = weekdayShort(next.date, langOf(hass));
  else if (next.when) when = t(hass, `alarm.${next.when}`);
  const days = config.days
    ? (mode ?? "").toLocaleLowerCase(langOf(hass))
    : t(hass, "alarm.every_day");
  const off = days
    ? t(hass, "alarm.off_days", { when: days })
    : t(hass, "alarm.off");
  const soon = when ? capital(`${when}, ${time}`) : t(hass, "alarm.on");
  let line = t(hass, on ? "alarm.on" : "alarm.off");
  if (when)
    line = t(hass, on ? "alarm.line_on" : "alarm.line_off", { when, time });
  return { on, time, second: on ? soon : off, line };
}

/** Why the alarm may not wake anybody: none of its lamps answers, or the last run went wrong. */
export function alarmWarning(
  hass: HomeAssistant | undefined,
  { lights, lights_label: label, status }: AlarmConfig,
): string | undefined {
  const last = hass?.states[status ?? ""]?.state ?? "";
  if (last.startsWith("FOUT")) return last;
  let ids = lights;
  if (!ids && label && hass?.entities)
    ids = Object.entries(hass.entities)
      .filter(
        ([id, entity]) =>
          id.startsWith("light.") && entity.labels?.includes(label),
      )
      .map(([id]) => id);
  return ids?.every((id) => isUnavail(hass?.states[id]))
    ? capital(t(hass, "alarm.no_light"))
    : undefined;
}
