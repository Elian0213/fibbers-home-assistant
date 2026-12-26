import { expect, waitFor } from "storybook/test";

import { INSIDE, tilesHass } from "../src/home/tiles.js";
import { closeDialog, deepAll, deepText, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Windows/Temperature",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The window of a sensor with a number: 24 hours, 7 days or 30 days as a graph, the lowest, usual and highest value, and what else its device measures. Invented household.",
      },
    },
  },
  // The window stays open for the accessibility test; the next story starts without.
  beforeEach: () => closeDialog,
};

const TILE = {
  type: "custom:fibbers-graph",
  variant: "tile",
  entity: INSIDE,
  name: "Inside",
};
const HISTORY = "history/history_during_period";
const STATISTICS = "recorder/statistics_during_period";

const dialog = () => deepAll(document.body, "[role=dialog]");
const dialogText = () => dialog().map(deepText).join(" ").replace(/\s+/g, " ");
const inDialog = (selector) => dialog().flatMap((el) => deepAll(el, selector));
const says = (...texts) =>
  waitFor(() => {
    const text = dialogText();
    texts.forEach((part) => expect(text).toContain(part));
  });
const pressed = () =>
  inDialog("button[aria-pressed=true]").map((el) => deepText(el).trim());
const measured = () =>
  inDialog("dl > div").map((el) => deepText(el).replace(/\s+/g, " ").trim());
const lines = () =>
  inDialog("figure svg path").map((path) => path.getAttribute("d"));

/** Open the window from the tile and look. */
const opened = (hass, look) =>
  story(TILE, {
    hass,
    width: 390,
    play: async (ctx) => {
      await press(ctx.canvasElement, "Inside");
      await look(ctx);
    },
  });

/** The last 24 hours, the three values and the rest of the kitchen sensor. */
export const Filled = opened(tilesHass(), async () => {
  await says(
    "20.4° inside",
    "Kitchen,",
    "min ago",
    "Now",
    "From this sensor",
    "Motion",
    "Clear",
    "Light",
    "2 lx",
    "Battery",
    "86%",
  );
  await says("21°", "19°", "17°");
  expect(pressed()).toEqual(["24 hours"]);
  expect(measured()).toEqual(["Lowest 17.5°", "Usual 19.6°", "Highest 20.7°"]);
  expect(inDialog("figure svg")[0]).toHaveAccessibleName(
    "Inside, 24 hours: between 17.5° and 20.7°",
  );
  // What it is about isn't in its own list.
  expect(inDialog("ul li")).toHaveLength(3);
});

// The times under the graph.
const moments = () => dialogText().match(/\b\d{1,2}:\d\d(?: [AP]M)?/g) ?? [];

/** A 24-hour clock in the profile: two digits under the graph. */
export const TwentyFourHours = opened(tilesHass(), async () => {
  await says("20.4° inside", "Now");
  expect(moments().length).toBeGreaterThanOrEqual(4);
  moments().forEach((time) => expect(time).toMatch(/^\d\d:00$/));
});

/** A 12-hour clock in the profile: "2:00 PM", without a zero in front. */
export const TwelveHours = opened(tilesHass({ clock: "12" }), async () => {
  await says("20.4° inside", "Now");
  expect(moments().length).toBeGreaterThanOrEqual(4);
  moments().forEach((time) =>
    expect(time).toMatch(/^([1-9]|1[0-2]):00 [AP]M$/),
  );
});

/** 7 days and 30 days come from the statistics; the usual value stays that of 30 days. */
export const SevenDays = opened(tilesHass(), async () => {
  await says("Usual");
  await press(document.body, "7 days");
  await waitFor(() => expect(pressed()).toEqual(["7 days"]));
  expect(measured()[1]).toBe("Usual 19.6°");
  await press(document.body, "30 days");
  await waitFor(() => expect(pressed()).toEqual(["30 days"]));
  expect(measured()).toHaveLength(3);
});

/** A sensor without statistics: only 24 hours, no buttons and no usual value. */
export const NoStatistics = opened(
  tilesHass({ answer: { [STATISTICS]: () => ({}) } }),
  async () => {
    await says("Lowest", "Highest");
    expect(measured()).toEqual(["Lowest 17.5°", "Highest 20.7°"]);
    expect(inDialog("button[aria-pressed]")).toHaveLength(0);
  },
);

/** The statistics can't be read: the 24 hours are still there. */
export const StatisticsFail = opened(
  tilesHass({
    answer: {
      [STATISTICS]: () => Promise.reject(new Error("unknown_command")),
    },
  }),
  async () => {
    await says("Lowest", "Highest");
    expect(inDialog("button[aria-pressed]")).toHaveLength(0);
  },
);

/** While the sensor was away the line stops. */
export const Gap = opened(
  tilesHass({
    answer: {
      [HISTORY]: (msg) => {
        const start = Date.parse(msg.start_time) / 1000;
        const row = (s, hours) => ({ s, lu: start + hours * 3600 });
        return {
          [INSIDE]: [
            row("19.0", 0),
            row("18.2", 6),
            row("unavailable", 9),
            row("19.8", 15),
            row("20.4", 22),
          ],
        };
      },
    },
  }),
  async () => {
    await says("Lowest");
    const [area, line] = lines();
    expect(line.match(/M/g)).toHaveLength(2);
    expect(area.match(/Z/g)).toHaveLength(2);
    expect(measured()[0]).toBe("Lowest 18.2°");
  },
);

/** Nothing measured yet. */
export const NoHistory = opened(
  tilesHass({
    answer: { [HISTORY]: () => ({}), [STATISTICS]: () => ({}) },
  }),
  async () => {
    await says("No history yet", "From this sensor");
    expect(inDialog("figure")).toHaveLength(0);
  },
);

/** Still asking. */
export const Loading = opened(
  tilesHass({ answer: { [HISTORY]: () => new Promise(() => {}) } }),
  async () => {
    await waitFor(() =>
      expect(inDialog("[role=status][aria-busy=true]")).toHaveLength(1),
    );
  },
);

/** It couldn't be loaded; the button asks again. */
export const Failed = (() => {
  let fails = true;
  const real = tilesHass();
  return story(TILE, {
    hass: tilesHass({
      answer: {
        [HISTORY]: (msg) =>
          fails ? Promise.reject(new Error("timeout")) : real.callWS(msg),
      },
    }),
    width: 390,
    play: async (ctx) => {
      fails = true;
      await press(ctx.canvasElement, "Inside");
      await says("Couldn't load the history", "Try again");
      expect(inDialog("[role=alert]")).toHaveLength(1);
      fails = false;
      await press(document.body, "Try again");
      await says("Lowest", "17.5°");
    },
  });
})();
