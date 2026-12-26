import { twelveHours } from "../src/fake-hass.js";
import { makeHass } from "../src/hass.js";
import { shows } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Inputs & Controls/Scheduler",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Wake/alarm control driven by HA helpers.",
      },
    },
  },
};

/** The full card: enabled wake time, fade window and weekday chips. */
export const Alarm = story({
  type: "custom:fibbers-scheduler",
  name: "Alarm",
  time: "input_datetime.alarm_time",
  enable: "input_boolean.alarm",
  duration: "input_number.alarm_fade",
  days: ["Mo", "Tu", "We", "Th", "Fr"],
});

/** Just the big time and enable pill — no fade window, no weekday chips. */
export const TimeOnly = story({
  type: "custom:fibbers-scheduler",
  name: "Alarm",
  time: "input_datetime.alarm_time",
  enable: "input_boolean.alarm",
});

/** No enable entity: the pill is dropped and the card reads as always-on. */
export const NoToggle = story({
  type: "custom:fibbers-scheduler",
  name: "Sunrise",
  time: "input_datetime.day_start",
  duration: "input_number.sunrise_duration",
});

/** A time-only helper with a date-only entity: the big time falls back to "—". */
export const NoTime = story({
  type: "custom:fibbers-scheduler",
  name: "Holiday",
  time: "input_datetime.holiday_start",
  enable: "input_boolean.alarm",
});

/** A 12-hour clock in the profile: the time, and the end of the fade. */
export const TwelveHours = story(
  {
    type: "custom:fibbers-scheduler",
    time: "input_datetime.alarm_time",
    duration: "input_number.alarm_fade",
  },
  {
    hass: twelveHours(
      makeHass({
        change: {
          "input_datetime.alarm_time": { state: "11:50:00" },
          "input_number.alarm_fade": { state: "20" },
        },
      }),
    ),
    play: shows("11:50 AM", "→ 12:10 PM"),
  },
);
