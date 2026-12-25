import { expect, waitFor } from "storybook/test";

import { lightsHass } from "../src/home/lights.js";
import { deepAll, deepText, fits, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Scene",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Scenes as tiles, three in a row and six on a wide page. The one turned on last is marked. Invented household.",
      },
    },
  },
};

const MOODS = [
  ["Bright", "sun"],
  ["Romantic", "heart"],
  ["Cozy fire", "fire"],
  ["Films", "clapperboard-play"],
  ["Ocean", "waterdrops"],
  ["Sunset", "sunset"],
  ["Relax", "moon-stars"],
  ["Read", "notebook"],
  ["Focus", "lightbulb"],
  ["Night light", "moon"],
  ["Party", "confetti"],
].map(([name, icon]) => ({
  name,
  icon: `solar:${icon}-bold-duotone`,
  scene: `scene.${name.toLowerCase().replace(" ", "_")}`,
}));

const moods = (count, more = {}) => ({
  type: "custom:fibbers-scene",
  scenes: MOODS.slice(0, count),
  ...more,
});
const at = (width, config, play) =>
  story(config, { hass: lightsHass(), width, play });

const tiles = (root) =>
  deepAll(root, "button[aria-pressed]").filter((el) => !el.hidden);
const marked = (root) =>
  tiles(root)
    .filter((el) => el.getAttribute("aria-pressed") === "true")
    .map((el) => deepText(el).trim());
// How many tiles are on the first line.
const inARow = (root) => {
  const tops = tiles(root).map((el) => el.getBoundingClientRect().top);
  return tops.filter((top) => top === tops[0]).length;
};

/** On a phone: three in a row, the first six, and a button for the rest. */
export const Phone = at(374, moods(11, { favourites: 6 }), async (ctx) => {
  await fits("Bright", "Sunset", "All 11 moods")(ctx);
  const root = ctx.canvasElement;
  expect(tiles(root)).toHaveLength(6);
  expect(inARow(root)).toBe(3);
  expect(tiles(root)[0].getBoundingClientRect().height).toBe(88);
  expect(marked(root)).toEqual(["Cozy fire"]);
});

/** On a desktop: six in a row. */
export const Desktop = at(1030, moods(11, { favourites: 6 }), async (ctx) => {
  await fits("All 11 moods")(ctx);
  expect(inARow(ctx.canvasElement)).toBe(6);
});

/** The button shows the rest, and folds them away again. */
export const All = at(374, moods(11, { favourites: 6 }), async (ctx) => {
  const root = ctx.canvasElement;
  await press(root, "All 11 moods");
  await fits("Party", "Less")(ctx);
  expect(tiles(root)).toHaveLength(11);
  await press(root, "Less");
  await waitFor(() => expect(tiles(root)).toHaveLength(6));
});

/** A tap turns the scene on, and it's the one that's marked from then on. */
export const TurnsOn = at(374, moods(6), async (ctx) => {
  const root = ctx.canvasElement;
  await fits("Ocean")(ctx);
  expect(deepText(root)).not.toContain("All 6");
  await press(root, "Ocean");
  const { hass } = root.querySelector("fibbers-scene");
  expect(hass.calls).toEqual([["scene.turn_on", { entity_id: "scene.ocean" }]]);
  await waitFor(() => expect(marked(root)).toEqual(["Ocean"]));
});

/** Without an icon of its own. */
export const DefaultIcon = at(
  374,
  {
    type: "custom:fibbers-scene",
    scenes: [
      { name: "Bright", scene: "scene.bright" },
      { name: "Films", scene: "scene.films" },
    ],
  },
  fits("Bright", "Films"),
);

/** One scene. */
export const Single = at(374, moods(1), fits("Bright"));

/** In half a column: two in a row, and a long name wraps. */
export const Narrow = at(171, moods(4), async (ctx) => {
  await fits("Romantic", "Cozy fire")(ctx);
  expect(inARow(ctx.canvasElement)).toBe(2);
});

const LONG = [
  "Reading in the evening",
  "Breakfast together",
  "Watching a film",
  "Dinner with friends",
  "Cleaning the house",
  "Good night everyone",
].map((name, i) => ({ name, scene: `scene.long_${i}` }));

// How many lines each word of the tile's name is on.
const wordLines = (tile) => {
  const [name] = deepAll(tile, "span");
  const text = [...name.childNodes].find(
    (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
  );
  return [...text.textContent.matchAll(/\S+/g)].map((word) => {
    const range = document.createRange();
    range.setStart(text, word.index);
    range.setEnd(text, word.index + word[0].length);
    return range.getClientRects().length;
  });
};

/** Long names on the narrowest phone: they break between words, on two lines at most. */
export const LongNames = at(
  304,
  { type: "custom:fibbers-scene", scenes: LONG },
  async (ctx) => {
    await fits("Reading in the evening", "Breakfast together")(ctx);
    tiles(ctx.canvasElement).forEach((tile) => {
      const [name] = deepAll(tile, "span");
      const line = parseFloat(getComputedStyle(name).lineHeight);
      expect(name.getBoundingClientRect().height).toBeLessThanOrEqual(
        2 * line + 1,
      );
      expect(wordLines(tile).every((lines) => lines === 1)).toBe(true);
    });
  },
);
