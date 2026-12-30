import { expect, waitFor } from "storybook/test";

import { fakeHass } from "../../src/fake-hass.js";
import { INSIDE, tilesHass } from "../../src/home/tiles.js";
import { forecast, weatherHass } from "../../src/home/weather.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Home/Sensor",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A number from the house with or without its graph, the weather, or a few numbers. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const sensor = (config) => ({ type: "custom:fibbers-sensor", ...config });
const TILE = sensor({ entity: INSIDE, name: "Inside", graph: true });
const OUTSIDE = sensor({ entity: "weather.home", name: "Outside" });
// The history of a sensor is shared for half a minute: another answer needs another sensor.
const other = (id, state = "20.4") => ({
  [id]: { ...tilesHass().states[INSIDE], entity_id: id, state },
});
const paths = (el) =>
  deepAll(el, "svg[preserveAspectRatio=none] path").map((path) =>
    path.getAttribute("d"),
  );

/** The tile of the home page, half a column wide: 20.4° inside, 17.5° last night. */
export const Graph = story(TILE, {
  hass: tilesHass(),
  width: 171,
  play: async (ctx) => {
    await fits(
      "Inside",
      "20.4°",
      "17.5° last night",
      "24 hours ago",
      "now",
    )(ctx);
    const [tile] = deepAll(ctx.canvasElement, "button");
    expect(tile.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    expect(deepAll(ctx.canvasElement, "button")).toHaveLength(1);
  },
});

/** The same in a whole column. */
export const GraphWide = story(TILE, {
  hass: tilesHass(),
  width: 390,
  play: fits("Inside", "20.4°", "17.5° last night"),
});

/** A tap on the tile opens the Temperature window. */
export const GraphOpens = story(TILE, {
  hass: tilesHass(),
  width: 171,
  play: async (ctx) => {
    await press(ctx.canvasElement, "Inside");
    await waitFor(() =>
      expect(
        deepAll(document.body, "[role=dialog]").map(deepText).join(" "),
      ).toContain("20.4° inside"),
    );
  },
});

/** The sensor is gone: the word in amber, no number and no graph. */
export const GraphOffline = story(
  { ...TILE, entity: "sensor.bedroom_temperature", name: "Bedroom" },
  {
    hass: tilesHass({
      change: other("sensor.bedroom_temperature", "unavailable"),
    }),
    width: 171,
    play: async (ctx) => {
      await fits("Bedroom", "Offline")(ctx);
      expect(paths(ctx.canvasElement)).toEqual([]);
      expect(deepText(ctx.canvasElement)).not.toContain("24 hours ago");
    },
  },
);

/** Nothing was measured yet: the value and the words, without a line. */
export const GraphNoHistory = story(
  { ...TILE, entity: "sensor.hall_temperature", name: "Hall" },
  {
    hass: tilesHass({ change: other("sensor.hall_temperature") }),
    width: 171,
    play: async (ctx) => {
      await fits("Hall", "20.4°", "No history")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("last night");
    },
  },
);

/** A sensor that was away for a while: the line stops and starts again. */
export const GraphGap = story(
  { ...TILE, entity: "sensor.attic_temperature", name: "Attic" },
  {
    hass: tilesHass({
      change: other("sensor.attic_temperature"),
      answer: {
        "history/history_during_period": (msg) => {
          const start = Date.parse(msg.start_time) / 1000;
          const row = (s, hours) => ({ s, lu: start + hours * 3600 });
          return {
            "sensor.attic_temperature": [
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
    width: 171,
    play: async (ctx) => {
      await fits("Attic", "20.4°")(ctx);
      await waitFor(() => {
        const [area, line] = paths(ctx.canvasElement);
        expect(line.match(/M/g)).toHaveLength(2);
        expect(area.match(/Z/g)).toHaveLength(2);
        // By time: the sensor went away after 9 of the 24 hours.
        expect(line).toContain("L37.5,");
        expect(line).toContain("M93.7,");
      });
    },
  },
);

/** An id that doesn't exist says so, with the option it came from. */
export const GraphWrongId = story(
  { ...TILE, entity: "sensor.kitchen_temprature" },
  {
    hass: tilesHass(),
    width: 171,
    play: fits("sensor.kitchen_temprature doesn't exist (option entity)"),
  },
);

const noGraph = async ({ canvasElement }) => {
  expect(deepAll(canvasElement, "svg[viewBox='0 0 150 48']")).toEqual([]);
};

/** The weather: the temperature, when the rain stops and the next 24 hours, in half a column. */
export const Weather = story(OUTSIDE, {
  hass: weatherHass(),
  width: 171,
  play: fits("Outside", "8°", "Rain until 22:00", "now", "tomorrow 11°"),
});

/** A 12-hour clock in the profile: "10:00 PM", without a zero in front, and it still fits. */
export const WeatherTwelveHours = story(OUTSIDE, {
  hass: { ...weatherHass(), locale: { time_format: "12" } },
  width: 171,
  play: fits("Outside", "8°", "Rain until 10:00 PM", "tomorrow 11°"),
});

/** The same tile in a whole column. */
export const WeatherWide = story(OUTSIDE, {
  hass: weatherHass(),
  play: shows("Outside", "8°", "Rain until 22:00", "tomorrow 11°"),
});

/** No rain today. */
export const WeatherDry = story(OUTSIDE, {
  hass: weatherHass({ state: "cloudy" }, (cb, msg) =>
    cb(forecast(msg, (f) => ({ ...f, condition: "cloudy" }))),
  ),
  width: 171,
  play: fits("Outside", "8°", "Dry today", "tomorrow 11°"),
});

/** A weather service without hours: the condition, and no graph. */
export const WeatherWithoutHours = story(OUTSIDE, {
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
export const WeatherOffline = story(OUTSIDE, {
  hass: weatherHass({ state: "unavailable" }),
  width: 171,
  play: async (ctx) => {
    await fits("Outside", "Offline")(ctx);
    expect(deepAll(ctx.canvasElement, "button")).toEqual([]);
  },
});

/** An entity that doesn't exist says so. */
export const WeatherWrongId = story(
  { ...OUTSIDE, entity: "weather.hom" },
  {
    hass: weatherHass(),
    play: shows("weather.hom doesn't exist (option entity)"),
  },
);

const hoursAgo = (n) => new Date(Date.now() - n * 3.6e6).toISOString();
const measured = (state, name, unit, more = {}) => ({
  state,
  attributes: { friendly_name: name, unit_of_measurement: unit, ...more },
});
const HOUSE = {
  "sensor.living": measured("21.43", "Living room", "°C"),
  "sensor.cpu": measured("8", "Processor", "%"),
  "sensor.heat": measured("51", "Temperature", "°C"),
  "sensor.disk": measured("21", "Disk", "%"),
  "sensor.memory": measured("unavailable", "Memory", "%"),
  "sensor.power": measured("1430", "Power", "W"),
  "sensor.started": measured(hoursAgo(5), "Started", undefined, {
    device_class: "timestamp",
  }),
  "sensor.alarm": measured(hoursAgo(-8), "Next alarm", undefined, {
    device_class: "timestamp",
  }),
  "binary_sensor.door": measured("on", "Door"),
};
const number = (entity, texts, more = {}) =>
  story(sensor({ entity, ...more }), {
    hass: fakeHass(HOUSE),
    width: 183,
    play: fits(...texts),
  });

/** Only the number, with its unit. */
export const OnlyTheNumber = number(
  "sensor.living",
  ["Living room", "21.4", "°C"],
  {
    decimals: 1,
  },
);

/** In the notation of the profile, with a second line and a unit of its own. */
export const NumberWithMore = number(
  "sensor.power",
  ["Now", "1,430", "watt", "The whole house"],
  { name: "Now", unit: "watt", secondary: "The whole house" },
);

/** How long ago a moment was. */
export const TimeAgo = number("sensor.started", ["Started", "5 hr ago"]);

/** A moment to come. */
export const TimeToCome = number("sensor.alarm", ["Next alarm", "in 8 hr"]);

/** `absolute_time`: the words of Home Assistant; here those of a stand-in. */
export const AbsoluteTime = number(
  "sensor.started",
  ["Started", "5 hours ago"],
  { absolute_time: true },
);

/** Not a number: the word of Home Assistant. */
export const Word = number("binary_sensor.door", ["Door", "on"]);

export const NumberOffline = number("sensor.memory", ["Memory", "Offline"]);

export const NumberWrongId = number("sensor.memry", [
  "sensor.memry doesn't exist (option entity)",
]);

const asked = async ({ canvasElement }, text) => {
  let id;
  canvasElement.addEventListener(
    "hass-more-info",
    (e) => {
      id = e.detail.entityId;
    },
    { once: true },
  );
  await press(canvasElement, text);
  return id;
};

/** A tap opens it. With `tap_action: none` there is nothing to tap. */
export const NumberOpens = story(sensor({ entity: "sensor.cpu" }), {
  hass: fakeHass(HOUSE),
  play: async (ctx) => expect(await asked(ctx, "Processor")).toBe("sensor.cpu"),
});

export const NothingToOpen = story(
  sensor({ entity: "sensor.cpu", tap_action: { action: "none" } }),
  {
    hass: fakeHass(HOUSE),
    play: async (ctx) => {
      await shows("Processor")(ctx);
      expect(deepAll(ctx.canvasElement, "button")).toEqual([]);
    },
  },
);

const SERVER = [
  { entity: "sensor.cpu", secondary: "Quiet" },
  { entity: "sensor.heat", max: 85, secondary: "Fine below 80°" },
  { entity: "sensor.disk" },
  { entity: "sensor.memory" },
];

/** Several numbers, two beside each other. */
export const Metrics = story(sensor({ metrics: SERVER }), {
  hass: fakeHass(HOUSE),
  width: 374,
  play: async (ctx) => {
    await fits("Processor", "Temperature", "Disk", "Memory", "Offline")(ctx);
    const tops = deepAll(ctx.canvasElement, "button").map(
      (el) => el.getBoundingClientRect().top,
    );
    expect(tops[0]).toBe(tops[1]);
    expect(tops[2]).toBeGreaterThan(tops[1]);
  },
});

/** `bars: true`: each with a bar, up to its `max`. */
export const Bars = story(sensor({ metrics: SERVER, bars: true }), {
  hass: fakeHass(HOUSE),
  width: 374,
  play: async (ctx) => {
    await fits("8%", "51°", "Fine below 80°", "Offline")(ctx);
    const parts = deepAll(ctx.canvasElement, ".bg-track > span").map((bar) =>
      Math.round(parseFloat(bar.style.width)),
    );
    expect(parts).toEqual([8, 60, 21]);
  },
});

/** Without a percentage or a `max` nobody knows how full it is: no bar. */
export const BarsWithoutAMax = story(
  sensor({ bars: true, metrics: [{ entity: "sensor.power" }] }),
  {
    hass: fakeHass(HOUSE),
    width: 374,
    play: async (ctx) => {
      await fits("1,430 W")(ctx);
      expect(deepAll(ctx.canvasElement, ".bg-track")).toEqual([]);
    },
  },
);

/** Four beside each other on a desktop. */
export const BarsWide = story(sensor({ metrics: SERVER, bars: true }), {
  hass: fakeHass(HOUSE),
  width: 1000,
  play: async (ctx) => {
    await waitFor(() =>
      expect(
        new Set(
          deepAll(ctx.canvasElement, "button").map(
            (el) => el.getBoundingClientRect().top,
          ),
        ).size,
      ).toBe(1),
    );
  },
});

/** The weather service refuses: it is asked again later, not with every state in the house. */
export const WeatherRefused = (() => {
  let times = 0;
  return story(OUTSIDE, {
    hass: weatherHass({}, () => {
      times += 1;
      throw new Error("refused");
    }),
    width: 171,
    play: async (ctx) => {
      await shows("Outside", "8°")(ctx);
      const card = ctx.canvasElement.querySelector("fibbers-sensor");
      // Home Assistant has a new state many times a second.
      for (let n = 0; n < 20; n += 1) {
        card.hass = { ...card.hass };

        await new Promise((done) => {
          setTimeout(done, 20);
        });
      }
      expect(times).toBeLessThanOrEqual(4);
    },
  });
})();

/** As many decimals as Home Assistant is set to, also with a graph. */
export const Precision = story(TILE, {
  hass: {
    ...tilesHass({
      change: { [INSIDE]: { ...tilesHass().states[INSIDE], state: "20.4367" } },
    }),
    entities: { [INSIDE]: { display_precision: 1 } },
  },
  width: 171,
  play: async (ctx) => {
    await shows("20.4°")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("20.43");
  },
});

const LIMIT = { "input_number.warm": { state: "24", attributes: {} } };

/** A line at a limit from a helper, also when the values stay under it. */
export const Limit = story(
  { ...TILE, limit: "input_number.warm", limit_name: "above this it's warm" },
  {
    hass: tilesHass({ change: LIMIT }),
    width: 374,
    play: async (ctx) => {
      await fits("20.4°", "above this it's warm")(ctx);
      const [line] = deepAll(ctx.canvasElement, "[data-limit]");
      const [box, chart] = [line, line.closest("svg")].map((el) =>
        el.getBoundingClientRect(),
      );
      expect(box.top).toBeGreaterThanOrEqual(chart.top);
      expect(box.top).toBeLessThan(chart.top + chart.height / 2);
    },
  },
);

export const LimitWrongId = story(
  { ...TILE, limit: "input_number.wram" },
  {
    hass: tilesHass(),
    width: 374,
    play: fits("20.4°", "input_number.wram doesn't exist (option limit)"),
  },
);

/** An empty `limit:` is no limit, not one at 0. */
export const LimitEmpty = story(
  { ...TILE, limit: null },
  {
    hass: tilesHass(),
    width: 374,
    play: async (ctx) => {
      await fits("20.4°")(ctx);
      await waitFor(() => expect(paths(ctx.canvasElement)).toHaveLength(2));
    },
  },
);

/** An empty answer is asked again with the next states, without waiting for a minute. */
export const HistoryComesLater = (() => {
  let times = 0;
  const id = "sensor.cellar_temperature";
  return story(sensor({ entity: id, name: "Cellar", graph: true }), {
    hass: tilesHass({
      change: other(id),
      answer: {
        "history/history_during_period": (msg) => {
          times += 1;
          const start = Date.parse(msg.start_time) / 1000;
          return times < 2
            ? {}
            : {
                [id]: [18, 19, 20].map((s, i) => ({
                  s: `${s}`,
                  lu: start + i * 3600,
                })),
              };
        },
      },
    }),
    width: 171,
    play: async ({ canvasElement }) => {
      const card = canvasElement.querySelector("fibbers-sensor");
      await waitFor(
        () => {
          card.hass = { ...card.hass };
          expect(paths(canvasElement)).toHaveLength(2);
        },
        { timeout: 6000, interval: 300 },
      );
    },
  });
})();
