import { expect, waitFor } from "storybook/test";

import { householdHass } from "../../src/household.js";
import { lightsHass } from "../../src/home/lights.js";
import { moreHass } from "../../src/home/more.js";
import { deepAll, deepText, fits, shows } from "../../src/shows.js";
import { renderCard, story } from "../../src/story.js";

export default {
  title: "Cards/Home/Title",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The title of a page or of a part of it, with one short fact. Invented household.",
      },
    },
  },
};

const CARD = { type: "custom:fibbers-title" };

/** The time of day and who is home. */
export const Home = story(
  { ...CARD, variant: "home" },
  {
    hass: moreHass(),
    play: async (ctx) => {
      await fits("Good", "Robin and Sam are home")(ctx);
      expect(deepAll(ctx.canvasElement, "h1")).toHaveLength(1);
    },
  },
);

/** With the name of who looks. */
export const HomeWithName = story(
  { ...CARD, variant: "home", name_from: "person.robin" },
  { hass: moreHass(), play: fits("Robin") },
);

/** Of lamps how many are on. */
export const Lamps = story(
  { ...CARD, title: "Lights", entity: "light.all_lights" },
  {
    hass: lightsHass(),
    play: async (ctx) => {
      await fits("Lights")(ctx);
      expect(deepText(ctx.canvasElement)).toMatch(/\d of \d+ on/);
    },
  },
);

/** Of anything else its state. */
export const WithState = story(
  { ...CARD, title: "Kitchen", entity: "binary_sensor.kitchen_motion" },
  { hass: moreHass(), play: fits("Kitchen", "Clear") },
);

/** A part of a page. */
export const Part = story(
  { ...CARD, title: "Rooms", variant: "part" },
  {
    hass: moreHass(),
    play: async ({ canvasElement }) => {
      await waitFor(() => expect(deepAll(canvasElement, "h2")).toHaveLength(1));
    },
  },
);

const goes = (stack, back) => ({
  ...story({ ...CARD, title: "Kitchen", back }),
  render: () => {
    window.FIBBERS.nav.stack = stack;
    return renderCard({ ...CARD, title: "Kitchen", back }, moreHass());
  },
});

/** Back, to `back` when there is no page before. */
export const Back = {
  ...goes([], "/home/more"),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(deepAll(canvasElement, "button")[0].ariaLabel).toBeTruthy(),
    );
    const box = deepAll(canvasElement, "button")[0].getBoundingClientRect();
    expect([box.width, box.height]).toEqual([48, 48]);
  },
};

/** A finance page: its name and the period. */
export const FinancePage = story(
  { ...CARD, page: "today" },
  {
    hass: householdHass(),
    play: async ({ canvasElement }) => {
      await waitFor(() =>
        expect(deepText(deepAll(canvasElement, "h1")[0]).trim()).not.toBe(""),
      );
    },
  },
);

export const WrongId = story(
  { ...CARD, title: "Lights", entity: "light.all_lihgts" },
  {
    hass: lightsHass(),
    play: shows("light.all_lihgts doesn't exist (option entity)"),
  },
);

/** A long title and a long fact wrap. */
export const Narrow = story(
  {
    ...CARD,
    title: "The guest room upstairs",
    entity: "light.all_lights",
    back: "/home/lights",
  },
  { hass: lightsHass(), width: 304, play: fits("The guest room upstairs") },
);
