/* The weather of the home pages: rain until 22:00, then four days. The forecast starts at the
 * next 22:00, so the hours read the same at any time of day. */
import { makeHass } from "../hass.js";

const HOUR = 3600e3;
const ENTITY = "weather.home";

const TEMPERATURES = [
  8, 7.4, 7, 6.4, 6.2, 6, 5.8, 5.6, 5.8, 6.6, 7.8, 9, 10, 10.7, 11, 10.8, 10,
  9.2, 8.6, 8.2, 8, 7.8, 7.6, 7.4,
];
const FIRST = [
  ["cloudy", 30],
  ["cloudy", 10],
  ["partlycloudy", 0],
  ["clear-night", 0],
];
const DAYS = [
  ["rainy", 9, 6, 80],
  ["partlycloudy", 11, 6, 10],
  ["rainy", 9, 5, 70],
  ["sunny", 12, 3, 0],
  ["cloudy", 10, 4, 20],
];

const at = (from, hours, minutes = 0) => {
  const date = new Date(from);
  date.setHours(hours, minutes, 0, 0);
  return date;
};

// The next time it's 22:00.
const dryFrom = () => {
  const now = new Date();
  return at(now, now.getHours() >= 22 ? 46 : 22);
};

// This hour with rain, then 24 hours from 22:00.
const hours = () => [
  {
    datetime: at(new Date(), new Date().getHours()).toISOString(),
    condition: "rainy",
    temperature: 8,
    precipitation_probability: 80,
  },
  ...TEMPERATURES.map((temperature, n) => ({
    datetime: new Date(dryFrom().getTime() + n * HOUR).toISOString(),
    condition: FIRST[n]?.[0] ?? "partlycloudy",
    temperature,
    precipitation_probability: FIRST[n]?.[1] ?? 0,
  })),
];

// Today and the four days after it.
const days = () =>
  DAYS.map(([condition, temperature, templow, chance], n) => ({
    datetime: at(new Date(), 12 + n * 24).toISOString(),
    condition,
    temperature,
    templow,
    precipitation_probability: chance,
  }));

export const states = {
  [ENTITY]: {
    state: "rainy",
    attributes: {
      friendly_name: "Home",
      temperature: 8,
      temperature_unit: "°C",
      apparent_temperature: 5,
      wind_speed: 18,
      wind_speed_unit: "km/h",
    },
  },
  "sun.sun": {
    state: "below_horizon",
    attributes: {
      friendly_name: "Sun",
      next_rising: at(dryFrom(), 31, 14).toISOString(),
      next_setting: at(dryFrom(), 42, 21).toISOString(),
    },
  },
};

/** What the forecast answers, each entry through `change`. */
export const forecast = (msg, change = (f) => f) => ({
  forecast: (msg.forecast_type === "hourly" ? hours() : days()).map(change),
});

export const answers = {
  "weather/subscribe_forecast": (msg) =>
    msg.entity_id === ENTITY ? forecast(msg) : undefined,
};

/** Times on a 24-hour clock, as the household has it. */
export const hass = { locale: { time_format: "24" } };

/**
 * A Home Assistant with this weather, for the stories of the card and its window. `patch` changes
 * the weather entity; `subscribe` answers the forecast, or throws when it can't be asked.
 */
export const weatherHass = (
  patch = {},
  subscribe = (cb, msg) => cb(forecast(msg)),
) => {
  const base = makeHass();
  Object.entries(states).forEach(([id, st]) => {
    base.states[id] = {
      entity_id: id,
      last_changed: "",
      last_updated: "",
      ...st,
      ...(id === ENTITY ? patch : {}),
    };
  });
  return {
    ...base,
    ...hass,
    connection: {
      subscribeMessage: (cb, msg) =>
        new Promise((done) => {
          done(subscribe(cb, msg));
        }).then(() => () => {}),
    },
  };
};
