import { expect, waitFor } from "storybook/test";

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
  title: "Cards/Inputs & Controls/Alarm",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Wake-up alarm on one tile — time, days, light + radio — with a window for its settings. `variant: compact` is one row with the switch.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

// What the window shows, wherever it hangs.
const inWindow = (...texts) =>
  shows(...texts)({ canvasElement: document.body });
const openedBy = async (ctx, name) => {
  let tile;
  await waitFor(() => {
    [tile] = deepAll(ctx.canvasElement, `button[aria-label^="${name}"]`);
    expect(tile).toBeTruthy();
  });
  tile.click();
};
// The alarm of the invented household is at 07:30.
const next = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() < 450 ? "today" : "tomorrow";
};

// The full drop-in config (mirrors the live dashboard).
const ALARM = {
  type: "custom:fibbers-alarm",
  name: "Wekker",
  icon: "solar:alarm-bold-duotone",
  enable: "input_boolean.wake_alarm_enabled",
  time: "input_datetime.wake_up_time",
  light_start: "input_datetime.wake_fade_start",
  duration: "input_number.wake_fade",
  brightness: "input_number.wake_brightness",
  days: "input_select.wake_days",
  radio_enable: "input_boolean.wake_radio_enabled",
  station: "input_select.wake_radio_station",
  volume: "input_number.wake_volume",
  status: "input_text.wake_status",
  config_path: "/dashboard-main/wekker",
};

// A hass with specific states patched onto a fresh mock.
const hassWith = (overrides) => {
  const h = makeHass();
  for (const [id, patch] of Object.entries(overrides)) {
    if (!h.states[id])
      h.states[id] = { entity_id: id, state: "", attributes: {} };
    Object.assign(
      h.states[id],
      typeof patch === "string" ? { state: patch } : patch,
    );
  }
  return h;
};

/** The whole alarm at a glance: time, day mode, fade start, light + radio
 * summaries and the last-run status, with the master toggle armed. Tap opens the
 * settings sheet. */
export const Armed = story(ALARM);

/** Disarmed — the tile drops into its off treatment, the next-occurrence reads
 * "Off" and the summaries dim; the toggle stays live. */
export const Disarmed = story(ALARM, {
  hass: hassWith({ "input_boolean.wake_alarm_enabled": "off" }),
});

/** Wake radio off — the radio summary reads "Radio off". */
export const RadioOff = story(ALARM, {
  hass: hassWith({ "input_boolean.wake_radio_enabled": "off" }),
});

/** No radio entities configured — the radio summary is absent entirely. */
export const NoRadio = story({
  type: "custom:fibbers-alarm",
  name: "Wekker",
  enable: "input_boolean.wake_alarm_enabled",
  time: "input_datetime.wake_up_time",
  light_start: "input_datetime.wake_fade_start",
  duration: "input_number.wake_fade",
  brightness: "input_number.wake_brightness",
  days: "input_select.wake_days",
});

/** An unavailable time entity — the big time falls back to "—" and the next
 * occurrence can't be computed. */
export const Unavailable = story(ALARM, {
  hass: hassWith({ "input_datetime.wake_up_time": "unavailable" }),
});

/** No reachable wake lamp — the exact state that makes the alarm silently fail,
 * flagged in the warning colour in place of the light summary. */
export const NoReachableLight = story({
  ...ALARM,
  lights: ["light.slaapkamer_defect"],
});

/** A `FOUT` status from the light automation — the status line turns amber. */
export const FoutStatus = story(ALARM, {
  hass: hassWith({
    "input_text.wake_status": "FOUT: geen enkele lamp bereikbaar om 08:40",
  }),
});

/** The window: the switch, the time with its arrows, the days, the light and the radio,
 * and the way to the alarm's own page at the bottom. */
export const Window = story(ALARM, {
  play: async (ctx) => {
    await openedBy(ctx, "Wekker");
    await inWindow(
      "Wekker",
      "09",
      "00",
      "Werkdagen",
      "Slowly brighter from 08:40",
      "IE · SPIN 1038, volume 15%",
      "All alarm settings",
    );
  },
});

/** Only a time: the window has the arrows and nothing else. */
export const WindowTimeOnly = story(
  { type: "custom:fibbers-alarm", time: "input_datetime.wake_up_time" },
  {
    play: async (ctx) => {
      await openedBy(ctx, "Alarm");
      await inWindow("Alarm", "09", "00");
      const text = deepText(document.querySelector("fibbers-window"));
      await expect(text).not.toContain("All alarm settings");
    },
  },
);

/** `variant: compact`, as on the Home page: the name with the time, what it does next, and
 * the switch. */
export const Compact = story(HOME, {
  hass: homeHass(),
  play: fits("Alarm 07:30", "Off, every day"),
});

/** On: the second line is the next time. */
export const CompactOn = story(HOME, {
  hass: homeHass({ "input_boolean.alarm": { state: "on" } }),
  play: (ctx) =>
    fits(
      "Alarm 07:30",
      `${next() === "today" ? "Today" : "Tomorrow"}, 07:30`,
    )(ctx),
});

/** The time helper doesn't answer: the word, and no switch that does nothing. */
export const CompactNotAvailable = story(HOME, {
  hass: homeHass({ "input_datetime.alarm_time": { state: "unavailable" } }),
  play: async (ctx) => {
    await fits("Alarm", "Not available")(ctx);
    await expect(deepAll(ctx.canvasElement, "[role=switch]")).toHaveLength(0);
  },
});

/** A helper that doesn't exist: its id and the option it came from. */
export const CompactWrongId = story(
  { ...HOME, time: "input_datetime.alarm_tyme" },
  {
    hass: homeHass(),
    play: fits("input_datetime.alarm_tyme doesn't exist (option time)"),
  },
);

/** The row opens the window of the picture. */
export const CompactWindow = story(HOME, {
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
export const CompactWindowChanges = story(HOME, {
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
export const CompactNarrow = story(HOME, {
  hass: homeHass(),
  width: 280,
  play: fits("Alarm 07:30", "Off, every day"),
});

/** Half a column on a phone, as it stands on a dashboard: the name stays in one piece. */
export const HalfColumn = story(ALARM, {
  width: 171,
  play: async (ctx) => {
    await fits("Wekker", "09:00", "Werkdagen")(ctx);
    const name = deepAll(ctx.canvasElement, "span").find(
      (el) => el.textContent.trim() === "Wekker" && !el.children.length,
    );
    await expect(name.getClientRects()).toHaveLength(1);
    await expect(name.getBoundingClientRect().height).toBeLessThan(30);
  },
});
