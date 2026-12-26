import { expect, waitFor } from "storybook/test";

import { INSIDE, tilesHass } from "../src/home/tiles.js";
import { closeDialog, deepAll, deepText, fits, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Status & Data/Graph",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Single-entity sparkline of recent history, drawn by time. `variant: tile` is the tile of the home page: the value, the lowest of last night and the last 24 hours. A tap opens the Temperature window.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const TILE = {
  type: "custom:fibbers-graph",
  variant: "tile",
  entity: INSIDE,
  name: "Inside",
};
// The history of a sensor is shared for half a minute: another answer needs another sensor.
const other = (id, state = "20.4") => ({
  [id]: { ...tilesHass().states[INSIDE], entity_id: id, state },
});
const paths = (el) =>
  deepAll(el, "svg[preserveAspectRatio=none] path").map((path) =>
    path.getAttribute("d"),
  );

/** The tile of the home page, half a column wide: 20.4° inside, 17.5° last night. */
export const Tile = story(TILE, {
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
export const TileWide = story(TILE, {
  hass: tilesHass(),
  width: 390,
  play: fits("Inside", "20.4°", "17.5° last night"),
});

/** A tap on the tile opens the Temperature window. */
export const TileOpens = story(TILE, {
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
export const TileOffline = story(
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
export const TileNoHistory = story(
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
export const TileGap = story(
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
        expect(line).toContain("L75.0,");
        expect(line).toContain("M187.5,");
      });
    },
  },
);

/** An id that doesn't exist says so, with the option it came from. */
export const TileWrongId = story(
  { ...TILE, entity: "sensor.kitchen_temprature" },
  {
    hass: tilesHass(),
    width: 171,
    play: fits("sensor.kitchen_temprature doesn't exist (option entity)"),
  },
);

/** Without `variant` it looks as before, and a tap opens the window too. */
export const Opens = story(
  { type: "custom:fibbers-graph", entity: INSIDE, decimals: 1 },
  {
    hass: tilesHass(),
    width: 390,
    play: async (ctx) => {
      await press(ctx.canvasElement, "Kitchen temperature");
      await waitFor(() =>
        expect(
          deepAll(document.body, "[role=dialog]").map(deepText).join(" "),
        ).toContain("20.4° kitchen temperature"),
      );
    },
  },
);

/** Default accent sparkline: reads the entity's last 24 h via `history/history_during_period`, unit + current value from the state. */
export const History = story({
  type: "custom:fibbers-graph",
  entity: "sensor.server_temperature",
  name: "Server · temperature",
  hours: 24,
});

/** Reads an entity's last 24 h of history with min/max stats and 1 decimal. */
export const Climate = story({
  type: "custom:fibbers-graph",
  entity: "sensor.living_room_temperature",
  name: "Climate · living room",
  hours: 24,
  decimals: 1,
  color: "amber",
  show_stats: true,
});

/** A literal `data` series overrides the fetch — the load of the server. */
export const Cpu = story({
  type: "custom:fibbers-graph",
  name: "Server · CPU",
  unit: "%",
  color: "blue",
  data: [
    8, 11, 9, 14, 22, 18, 12, 10, 9, 13, 27, 41, 33, 21, 16, 12, 10, 9, 11, 15,
    13, 10, 9, 8,
  ],
});

/** Line only (no area fill). */
export const LineOnly = story({
  type: "custom:fibbers-graph",
  name: "Humidity",
  unit: "%",
  fill: false,
  color: "green",
  data: [52, 53, 55, 54, 56, 58, 57, 55, 54, 53, 52, 51, 52, 54, 55, 56],
});

/** A red, taller trace for a spiky metric emphasised via `height`. */
export const Tall = story({
  type: "custom:fibbers-graph",
  name: "Server · memory",
  unit: "%",
  color: "red",
  height: 80,
  show_stats: true,
  data: [34, 36, 40, 55, 72, 61, 44, 38, 35, 33, 48, 66, 58, 41, 37, 34],
});

/** Fewer than two points: the "no history" line instead of a sparkline. */
export const NoHistory = story({
  type: "custom:fibbers-graph",
  name: "No history",
  unit: "%",
  data: [42],
});
