import { expect } from "storybook/test";

import { lightsHass } from "../src/home/lights.js";
import { deepAll, fits, shows } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Shell & Navigation/Section",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The title of a section, or with `variant: page` the title of a page.",
      },
    },
  },
};

const page = (config, play, width = 374) =>
  story(
    { type: "custom:fibbers-section", variant: "page", ...config },
    { hass: lightsHass(), width, play },
  );

/** The title of a section, a real heading. */
export const Default = story(
  { type: "custom:fibbers-section", label: "Rooms" },
  {
    play: async (ctx) => {
      await shows("Rooms")(ctx);
      expect(deepAll(ctx.canvasElement, "h2")).toHaveLength(1);
    },
  },
);

/** A longer title. */
export const LongLabel = story(
  { type: "custom:fibbers-section", label: "Playing and alarm" },
  { width: 171, play: fits("Playing and alarm") },
);

/** The title of a page, with how many of the lights are on. */
export const Page = page(
  { label: "Lights", entity: "light.all_lights" },
  async (ctx) => {
    await fits("Lights", "3 of 6 on")(ctx);
    const [title] = deepAll(ctx.canvasElement, "h1");
    expect(getComputedStyle(title).fontSize).toBe("24px");
  },
);

/** Only the title. */
export const PageTitle = page({ label: "Music" }, async (ctx) => {
  await fits("Music")(ctx);
  expect(deepAll(ctx.canvasElement, "h1")).toHaveLength(1);
});

/** One lamp counts as one. */
export const PageOneLamp = page(
  { label: "Hall", entity: "light.hall" },
  fits("0 of 1 on"),
);

/** Too narrow for one line: the count goes under the title. */
export const PageNarrow = page(
  { label: "Lights upstairs", entity: "light.all_lights" },
  fits("Lights upstairs", "3 of 6 on"),
  171,
);

/** A light that doesn't exist: its id and the option it came from. */
export const PageWrongId = page(
  { label: "Lights", entity: "light.attic" },
  fits("light.attic doesn't exist (option entity)"),
);
