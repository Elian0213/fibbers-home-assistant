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
