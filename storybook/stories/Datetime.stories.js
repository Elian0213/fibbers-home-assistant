import { twelveHours } from "../src/fake-hass.js";
import { makeHass } from "../src/hass.js";
import { shows } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Inputs & Controls/Datetime",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Time / date row for input_datetime.",
      },
    },
  },
};

/** A time-only helper, shown big like the scheduler's wake time. */
export const Time = story({
  type: "custom:fibbers-datetime",
  entity: "input_datetime.day_start",
  name: "Day starts at",
  icon: "solar:sunrise-bold-duotone",
});

/** Time-only, falling back to the entity's own icon and friendly name. */
export const AlarmTime = story({
  type: "custom:fibbers-datetime",
  entity: "input_datetime.alarm_time",
});

/** A date-only helper, localised (not an ISO string). */
export const DateOnly = story({
  type: "custom:fibbers-datetime",
  entity: "input_datetime.holiday_start",
  name: "Holiday",
  icon: "solar:calendar-bold-duotone",
});

/** Both has_date and has_time — the combined date+time value, localised. */
export const DateAndTime = story({
  type: "custom:fibbers-datetime",
  entity: "input_datetime.appointment",
  name: "Appointment",
  icon: "solar:calendar-mark-bold-duotone",
});

/** Missing / unavailable entity — the guarded "not available" placeholder. */
export const Unavailable = story({
  type: "custom:fibbers-datetime",
  entity: "input_datetime.does_not_exist",
  name: "Holiday",
});

/** A 12-hour clock in the profile. */
export const TwelveHours = story(
  { type: "custom:fibbers-datetime", entity: "input_datetime.alarm_time" },
  { hass: twelveHours(makeHass()), play: shows("7:30 AM") },
);
