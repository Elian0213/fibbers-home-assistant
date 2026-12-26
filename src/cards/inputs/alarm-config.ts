/* The config surface shared by the fibbers-alarm tile and its sheet body. Kept in one
 * place so the two elements can't drift; the time helpers they both use live in
 * @shared/time. */
import { langOf, t } from "@shared/i18n";
import { clockTime, weekdayShort } from "@shared/time";
import type { HomeAssistant, LovelaceCardConfig } from "@/types/home-assistant";

import { dayModeToWeekdays, nextAlarm } from "./next-occurrence";

export interface AlarmConfig extends LovelaceCardConfig {
  /** input_datetime (time-only) — the alarm time. The only required key. */
  time: string;
  /** `compact` is one row with a switch. */
  variant?: "compact";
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

/**
 * Validate a shared alarm config: `time` is required, and `lights` /
 * `lights_label` are mutually exclusive. Throws with a `tag`-prefixed message so
 * the editor surfaces it. Called from both elements' setConfig.
 * @param config @param tag — the element name for the error message
 */
export function assertAlarmConfig(
  config: AlarmConfig | null | undefined,
  tag: string,
): void {
  if (!config || !config.time)
    throw new Error(`${tag}: \`time\` (an input_datetime) is required`);
  if (config.lights != null && config.lights_label != null)
    throw new Error(`${tag}: set \`lights\` or \`lights_label\`, not both`);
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
