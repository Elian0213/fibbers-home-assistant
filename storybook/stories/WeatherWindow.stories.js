import { expect, waitFor } from "storybook/test";

import { closeDialog, deepAll, deepText, press } from "../src/shows.js";
import { story } from "../src/story.js";
import { forecast, states, weatherHass } from "../src/home/weather.js";

export default {
  title: "Cards/Status & Data/Weather window",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "The window of a weather entity: the next hours, the next days, wind and the sun.",
      },
    },
  },
  // The next story starts at the page itself.
  beforeEach: () => closeDialog,
};

const TILE = {
  type: "custom:fibbers-weather",
  variant: "tile",
  entity: "weather.home",
  name: "Outside",
};
const sheet = () => document.querySelector("fibbers-window");
const words = () => deepText(sheet()).replace(/\s+/g, " ");
/** Open the window from the tile and wait for these texts in it. */
const opens =
  (...texts) =>
  async ({ canvasElement }) => {
    await press(canvasElement, "Outside");
    await waitFor(() => {
      expect(sheet()?.open).toBe(true);
      texts.forEach((text) => expect(words()).toContain(text));
    });
  };
const weekday = (days) =>
  new Date(Date.now() + days * 864e5).toLocaleDateString("en", {
    weekday: "long",
  });

const FILLED = [
  "8° and rain",
  "Feels like 5°, dry after 22:00",
  "Next hours",
  "chance of rain",
  "Now",
  "80%",
  "22:00",
  "30%",
  "23:00",
  "00:00",
  "01:00",
  "Next days",
  "Tomorrow",
  "11°",
  weekday(2),
  "70%",
  weekday(4),
  "More",
  "Wind",
  "18 km/h",
  "Sunrise",
  "07:14",
  "Sunset",
  "18:21",
];

/** The next hours with the chance of rain, the next days, then wind and the sun. */
export const Open = story(TILE, {
  hass: weatherHass(),
  play: async (ctx) => {
    await opens(...FILLED)(ctx);
    expect(deepAll(sheet(), "ol > li").length).toBe(5);
    expect(deepAll(sheet(), "ul > li").length).toBe(4);
    expect(deepAll(sheet(), "dl > div").length).toBe(3);
  },
});

/** A 12-hour clock in the profile: the hours, midnight and the sun without a zero in front. */
export const TwelveHours = story(TILE, {
  hass: { ...weatherHass(), locale: { time_format: "12" } },
  play: async (ctx) => {
    await opens(
      "dry after 10:00 PM",
      "10 PM",
      "11 PM",
      "12 AM",
      "1 AM",
      "7:14 AM",
      "6:21 PM",
    )(ctx);
    expect(words()).not.toMatch(/\b0\d:\d\d [AP]M/);
    expect(words()).not.toMatch(/\b\d\d:\d\d(?! [AP]M)/);
    // Every time is on one line of its own column.
    deepAll(sheet(), "ol > li > span:first-child").forEach((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      expect(range.getClientRects()).toHaveLength(1);
      expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth + 1);
    });
  },
});

/** The same in the light theme. */
export const OpenLight = { ...Open, globals: { theme: "light" } };

/** From the card without a variant: the same window. Without hours the line has no time. */
export const FromTheCard = story(
  { type: "custom:fibbers-weather", entity: "weather.home", name: "Outside" },
  { hass: weatherHass(), play: opens("8° and rain", "Feels like 5°", "22:00") },
);

/** A forecast without a chance of rain or a "feels like": those leave. */
export const WithoutChance = story(TILE, {
  hass: weatherHass(
    {
      attributes: {
        ...states["weather.home"].attributes,
        apparent_temperature: null,
      },
    },
    (cb, msg) =>
      cb(forecast(msg, (f) => ({ ...f, precipitation_probability: null }))),
  ),
  play: async (ctx) => {
    await opens(
      "8° and rain",
      "Dry after 22:00",
      "Next hours",
      "Tomorrow",
    )(ctx);
    expect(words()).not.toContain("chance of rain");
    expect(words()).not.toContain("Feels like");
    expect(words()).not.toContain("%");
  },
});

/** Waiting for the forecast. */
export const Loading = story(TILE, {
  hass: weatherHass({}, () => {}),
  play: async (ctx) => {
    await opens("8° and rain")(ctx);
    expect(deepAll(sheet(), "[aria-busy=true]").length).toBe(1);
  },
});

/** A weather service without a forecast still has the wind and the sun. */
export const NoForecast = story(TILE, {
  hass: weatherHass({}, (cb) => cb({ forecast: [] })),
  play: opens("8° and rain", "No forecast yet", "Wind", "18 km/h", "Sunrise"),
});

let broken = true;

/** The forecast couldn't be asked: a button asks again. */
export const Failed = {
  ...story(TILE, {
    hass: weatherHass({}, (cb, msg) => {
      if (broken) throw new Error("no answer");
      cb(forecast(msg));
    }),
    play: async (ctx) => {
      await opens("Couldn't load the forecast", "Try again")(ctx);
      broken = false;
      await press(sheet(), "Try again");
      await waitFor(() => expect(words()).toContain("Next hours"));
    },
  }),
  beforeEach: () => {
    broken = true;
  },
};

/** The weather service is offline. */
export const Offline = story(
  { type: "custom:fibbers-weather", entity: "weather.home", name: "Outside" },
  {
    hass: weatherHass({ state: "unavailable" }),
    play: async (ctx) => {
      await opens("Home", "Offline")(ctx);
      expect(words()).not.toContain("Next hours");
    },
  },
);
