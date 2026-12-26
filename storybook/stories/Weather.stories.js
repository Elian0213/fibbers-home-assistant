import { expect } from "storybook/test";

import { forecast, weatherHass } from "../src/home/weather.js";
import { deepAll, fits, shows } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Status & Data/Weather",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Current conditions and a short forecast.",
      },
    },
  },
};

const CARD = {
  type: "custom:fibbers-weather",
  entity: "weather.home",
  name: "Outside",
};
// The same weather with another condition, now and in the forecast.
const weather = (condition, temperature) =>
  weatherHass(
    {
      state: condition,
      attributes: {
        friendly_name: "Home",
        temperature,
        temperature_unit: "°C",
      },
    },
    (cb, msg) => cb(forecast(msg, (f) => ({ ...f, condition }))),
  );

/** Current conditions plus the default five-day forecast strip. */
export const Default = story(CARD, { hass: weatherHass() });

/** A trimmed strip: `days: 3` keeps only the next three forecast columns. */
export const Compact = story({ ...CARD, days: 3 }, { hass: weatherHass() });

/** No `name` — the card falls back to the entity's friendly name for the label. */
export const FriendlyNameFallback = story(
  { type: "custom:fibbers-weather", entity: "weather.home" },
  { hass: weatherHass() },
);

/** A `sunny` entity — the sun icon with a warm temperature. */
export const Sunny = story(CARD, { hass: weather("sunny", 24) });

/** A `rainy` entity — the rain-cloud icon over a cool, wet forecast. */
export const Rainy = story(CARD, { hass: weather("rainy", 13) });

/** A `clear-night` entity — the moon icon for an overnight reading. */
export const ClearNight = story(CARD, { hass: weather("clear-night", 11) });

/** An `unavailable` entity — its name with "Offline". */
export const Unavailable = story(CARD, {
  hass: weatherHass({ state: "unavailable" }),
});

const TILE = {
  type: "custom:fibbers-weather",
  variant: "tile",
  entity: "weather.home",
  name: "Outside",
};
const noGraph = async ({ canvasElement }) => {
  expect(deepAll(canvasElement, "svg[viewBox='0 0 150 48']")).toEqual([]);
};

/** `variant: tile` — the temperature, when the rain stops and the next 24 hours, in half a column. */
export const Tile = story(TILE, {
  hass: weatherHass(),
  width: 171,
  play: fits("Outside", "8°", "Rain until 22:00", "now", "tomorrow 11°"),
});

/** A 12-hour clock in the profile: "10:00 PM", without a zero in front, and it still fits. */
export const TileTwelveHours = story(TILE, {
  hass: { ...weatherHass(), locale: { time_format: "12" } },
  width: 171,
  play: fits("Outside", "8°", "Rain until 10:00 PM", "tomorrow 11°"),
});

/** The same tile in a whole column. */
export const TileWide = story(TILE, {
  hass: weatherHass(),
  play: shows("Outside", "8°", "Rain until 22:00", "tomorrow 11°"),
});

/** No rain today. */
export const TileDry = story(TILE, {
  hass: weatherHass({ state: "cloudy" }, (cb, msg) =>
    cb(forecast(msg, (f) => ({ ...f, condition: "cloudy" }))),
  ),
  width: 171,
  play: fits("Outside", "8°", "Dry today", "tomorrow 11°"),
});

/** A weather service without hours: the condition, and no graph. */
export const TileWithoutHours = story(TILE, {
  hass: weatherHass({}, (cb, msg) => {
    if (msg.forecast_type === "hourly") throw new Error("not supported");
    cb(forecast(msg));
  }),
  width: 171,
  play: async (ctx) => {
    await fits("Outside", "8°", "Rain")(ctx);
    await noGraph(ctx);
  },
});

/** The weather service is offline: the word, and nothing to open. */
export const TileOffline = story(TILE, {
  hass: weatherHass({ state: "unavailable" }),
  width: 171,
  play: async (ctx) => {
    await fits("Outside", "Offline")(ctx);
    expect(deepAll(ctx.canvasElement, "button")).toEqual([]);
  },
});

/** An entity that doesn't exist says so. */
export const WrongId = story(
  { ...TILE, entity: "weather.hom" },
  {
    hass: weatherHass(),
    play: shows("weather.hom doesn't exist (option entity)"),
  },
);
