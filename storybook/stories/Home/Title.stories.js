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

const page = (name, ...texts) =>
  story(
    { ...CARD, page: name },
    {
      hass: householdHass(),
      play: async (ctx) => {
        await fits(...texts)(ctx);
        expect(deepAll(ctx.canvasElement, "h1")).toHaveLength(1);
      },
    },
  );

/** The finance pages, each with its fact. */
export const Today = page("today", "Today", "Monday 3 March");
export const Plan = page("plan", "Plan", "211 days to go");
export const Past = page("past", "Past");
export const Accounts = page("accounts", "Accounts", "Updated 38 minutes ago");

/** The sensors aren't there: only the name. */
export const WithoutBridge = story(
  { ...CARD, page: "plan" },
  {
    hass: { ...householdHass(), states: {}, entities: {} },
    play: async (ctx) => {
      await shows("Plan")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("to go");
    },
  },
);

/** The greeting follows the time of day, also when nobody comes or goes. */
export const GreetingChanges = {
  ...story({ ...CARD, variant: "home" }),
  render: () => renderCard({ ...CARD, variant: "home" }, moreHass()),
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector("fibbers-title");
    await card.updateComplete;
    const RealDate = Date;
    const at = (hour) => {
      const time = new RealDate(2031, 2, 3, hour).getTime();
      window.Date = class extends RealDate {
        constructor(...args) {
          super(...(args.length ? args : [time]));
        }

        static now() {
          return time;
        }
      };
      card.hass = { ...card.hass };
      return card.updateComplete;
    };
    try {
      await at(8);
      const morning = deepText(card);
      await at(20);
      expect(deepText(card)).not.toBe(morning);
    } finally {
      window.Date = RealDate;
    }
  },
};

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
