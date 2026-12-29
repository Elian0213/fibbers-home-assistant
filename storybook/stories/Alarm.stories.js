import { expect, waitFor } from "storybook/test";

import { twelveHours } from "../src/fake-hass.js";
import { ALARM as HOME } from "../src/home/music.js";
import { homeHass } from "../src/home-pages.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../src/shows.js";
import { story } from "../src/story.js";
import { makeHass } from "../src/hass.js";

export default {
  title: "Windows/Alarm",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The alarm: the switch, the time with its arrows, the days, and the light and the radio that go with it. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

// What the window shows, wherever it hangs.
const inWindow = (...texts) =>
  shows(...texts)({ canvasElement: document.body });
// The alarm of the invented household is at 07:30.
const next = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() < 450 ? "today" : "tomorrow";
};

// Every helper the alarm can have.
const ALARM = {
  type: "custom:fibbers-list",
  rows: [
    {
      kind: "alarm",
      icon: "solar:alarm-bold-duotone",
      enable: "input_boolean.alarm",
      time: "input_datetime.alarm_time",
      light_start: "input_datetime.alarm_light_start",
      duration: "input_number.alarm_fade",
      brightness: "input_number.alarm_brightness",
      days: "input_select.alarm_days",
      radio_enable: "input_boolean.alarm_radio",
      station: "input_select.alarm_station",
      volume: "input_number.alarm_volume",
      status: "input_text.alarm_status",
      config_path: "/home/alarm",
    },
  ],
};

const hassWith = (id, state) => makeHass({ change: { [id]: { state } } });

/** The window: the switch, the time with its arrows, the days, the light and the radio,
 * and the way to the alarm's own page at the bottom. */
export const Window = story(ALARM, {
  play: async (ctx) => {
    await press(ctx.canvasElement, "Alarm");
    await inWindow(
      "Alarm",
      "07",
      "30",
      "Every day",
      "Slowly brighter from 07:15",
      "Radio Two, volume 25%",
      "All alarm settings",
    );
  },
});

/** Only a time: the window has the arrows and nothing else. */
export const WindowTimeOnly = story(
  {
    type: "custom:fibbers-list",
    rows: [{ kind: "alarm", time: "input_datetime.alarm_time" }],
  },
  {
    play: async (ctx) => {
      await press(ctx.canvasElement, "Alarm");
      await inWindow("Alarm", "07", "30");
      const text = deepText(document.querySelector("fibbers-window"));
      await expect(text).not.toContain("All alarm settings");
    },
  },
);

/** On: the second line is the next time. */
export const On = story(HOME, {
  hass: homeHass({ "input_boolean.alarm": { state: "on" } }),
  play: (ctx) =>
    fits(
      "Alarm 07:30",
      `${next() === "today" ? "Today" : "Tomorrow"}, 07:30`,
    )(ctx),
});

/** None of its lamps answers: the row says so in orange. */
export const NoReachableLight = story(
  { ...ALARM, rows: [{ ...ALARM.rows[0], lights: ["light.bedroom"] }] },
  {
    hass: hassWith("light.bedroom", "unavailable"),
    play: fits("No lamp reachable"),
  },
);

/** The last run went wrong. */
export const LastRunFailed = story(ALARM, {
  hass: hassWith(
    "input_text.alarm_status",
    "FOUT: no lamp could be reached at 07:15",
  ),
  play: fits("FOUT: no lamp could be reached at 07:15"),
});

/** The time helper doesn't answer: the word, and no switch that does nothing. */
export const NotAvailable = story(HOME, {
  hass: homeHass({ "input_datetime.alarm_time": { state: "unavailable" } }),
  play: async (ctx) => {
    await fits("Alarm", "Not available")(ctx);
    await expect(deepAll(ctx.canvasElement, "[role=switch]")).toHaveLength(0);
  },
});

/** The row opens the window of the picture. */
export const WindowFromHome = story(HOME, {
  hass: homeHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Alarm 07:30");
    await inWindow(
      `Off. The next one would be ${next()}, 07:30`,
      "07",
      "30",
      "Every day",
      "Workdays",
      "Weekend",
      "Light",
      "Slowly brighter from 07:15",
      "Radio",
      "Radio Two, volume 25%",
      "All alarm settings",
    );
  },
});

/** An arrow moves the time at once; the days are picked with a tap. */
export const WindowFromHomeChanges = story(HOME, {
  hass: homeHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Alarm 07:30");
    await inWindow("All alarm settings");
    const dialog = document.querySelector("fibbers-window");
    const up = deepAll(dialog, 'button[aria-label="Minute up"]')[0];
    up.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    up.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    await inWindow("31");
    await press(dialog, "Weekend");
    await waitFor(() =>
      expect(
        deepAll(dialog, "button[aria-pressed=true]")[0].textContent,
      ).toContain("Weekend"),
    );
  },
});

/** Narrow, as in a column next to another one. */
export const Narrow = story(HOME, {
  hass: homeHass(),
  width: 280,
  play: fits("Alarm 07:30", "Off, every day"),
});

/** Half a column on a phone. */
export const HalfColumn = story(ALARM, {
  width: 171,
  play: fits("Alarm 07:30"),
});

/** A 12-hour clock in the profile, in half a column. */
export const TwelveHours = story(ALARM, {
  hass: twelveHours(makeHass()),
  width: 171,
  play: fits("Alarm 7:30 AM"),
});

/** The latest hours are the widest. */
export const TwelveHoursLate = story(ALARM, {
  hass: twelveHours(hassWith("input_datetime.alarm_time", "22:30:00")),
  width: 171,
  play: fits("10:30 PM"),
});

/** The window on a 12-hour clock: past noon the hours start again. What is saved has 24. */
export const TwelveHoursWindow = (() => {
  const hass = twelveHours(
    homeHass({ "input_datetime.alarm_time": { state: "11:30:00" } }),
  );
  const saved = [];
  hass.callService = async (_domain, _service, data) => {
    saved.push(data.time);
  };
  return story(HOME, {
    hass,
    width: 320,
    play: async (ctx) => {
      saved.length = 0;
      await press(ctx.canvasElement, "Alarm 11:30 AM");
      await inWindow("11", "30", "AM", "Slowly brighter from 7:15 AM");
      const dialog = document.querySelector("fibbers-window");
      const [up] = deepAll(dialog, 'button[aria-label="Hour up"]');
      up.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      up.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      await inWindow("12", "30", "PM");
      await waitFor(() => expect(saved).toEqual(["12:30:00"]));
    },
  });
})();
