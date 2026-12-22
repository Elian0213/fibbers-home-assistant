import { expect } from "storybook/test";
import { answering, householdHass, never } from "../../src/household.js";
import { deepAll, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Month Strip",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What was spent per month: red with an arrow up above usual, green with an arrow down below, as Fibbers Bridge's spending table flags them. Tapping a month shows it on every Past card of the same `group`. Below 720 px there is room for six months. Invented household, March 2030 to March 2031.",
      },
    },
  },
};

const STRIP = { type: "custom:fibbers-month-strip" };

// Cards that ask for the same months share one answer, and cards of one group
// the month: a story with its own answer needs its own count and group.

/** Filled: the last complete month shown, the running one lighter. */
export const Filled = story(STRIP, {
  hass: householdHass(),
  play: shows("Spent per month", "usual €2,018", "↑2.5k", "↓1.5k", "Feb"),
});

/** From 720 px: all thirteen months. */
export const Wide = story(STRIP, {
  hass: householdHass(),
  parameters: { frameWidth: "900px" },
  play: shows("Spent per month"),
});

/** By pay period instead of calendar month. */
export const ByPeriod = story(
  { ...STRIP, basis: "period", group: "strip-periods" },
  { hass: householdHass(), play: shows("1 Feb") },
);

const visibleMonths = (canvasElement) =>
  deepAll(canvasElement, "li").filter((li) => li.offsetParent !== null);

/** A month before the last six moves the six along. */
export const OlderMonth = story(
  { ...STRIP, group: "strip-older" },
  {
    hass: householdHass(),
    width: 320,
    play: async (ctx) => {
      await press(ctx.canvasElement, "April 2030");
      await fits("Apr")(ctx);
      const shown = visibleMonths(ctx.canvasElement);
      expect(shown).toHaveLength(6);
      expect(shown[0].textContent).toContain("April 2030");
    },
  },
);

/** Thirteen heavy months on the narrowest phone. */
export const LargeAmounts = story(
  { ...STRIP, count: 12, group: "strip-large" },
  {
    hass: householdHass(
      {},
      {
        send: answering({
          spending_table: (_, table) => ({
            ...table,
            total: {
              ...table.total,
              values: table.total.values.map(() => 13456.78),
              flags: table.total.flags.map(() => "above"),
              average: 12345.67,
            },
          }),
        }),
      },
    ),
    width: 320,
    play: fits("usual €12,346", "↑13.5k"),
  },
);

/** Loading: the bridge has not answered yet. */
export const Loading = story(
  { ...STRIP, count: 7, group: "strip-loading" },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...STRIP, count: 5, group: "strip-empty" },
  {
    hass: householdHass(
      {},
      {
        send: answering({
          spending_table: (_, table) => ({ ...table, columns: [] }),
        }),
      },
    ),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(STRIP, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
