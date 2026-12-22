import { expect } from "storybook/test";
import { answering, householdHass, never } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Category List",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Where the money of the month the Past page shows went: the categories, largest first, with an arrow when one is above or below usual. A category opens its window; the buttons show every category, the months in a table and the month's payments. Invented household.",
      },
    },
  },
};

const LIST = { type: "custom:fibbers-category-list" };

const withTable = (change) =>
  householdHass({}, { send: answering({ spending_table: change }) });

/** Filled: the six largest of February 2031. */
export const Filled = story(LIST, {
  hass: householdHass(),
  play: shows(
    "Where it went",
    "Rent €845",
    "Shopping ↑€264",
    "All 8",
    "By month",
    "Payments",
  ),
});

/** Every category in place, and back. */
export const EveryCategory = story(LIST, {
  hass: householdHass(),
  width: 320,
  play: async (ctx) => {
    await press(ctx.canvasElement, "All 8");
    await fits("Hobbies ↓€45", "Only the largest")(ctx);
    expect(deepAll(ctx.canvasElement, "li")).toHaveLength(8);
  },
});

/** By pay period. */
export const ByPeriod = story(
  { ...LIST, basis: "period", group: "categories-periods" },
  { hass: householdHass(), play: shows("Rent") },
);

/** Nothing was spent yet. */
export const NothingSpent = story(
  { ...LIST, count: 12, group: "categories-none" },
  {
    hass: withTable((_, table) => ({ ...table, rows: [] })),
    play: shows("Nothing was spent this month.", "By month"),
  },
);

/** A hundred categories with long names and large amounts. */
export const ManyLongNames = story(
  { ...LIST, count: 11, group: "categories-long" },
  {
    hass: withTable((_, table) => ({
      ...table,
      rows: Array.from({ length: 100 }, (_row, i) => ({
        ...table.rows[0],
        category: `category-${i}`,
        label: `Category ${i} and everything else that belongs to it`,
        values: table.columns.map(() => 12345.67 - i),
      })),
    })),
    width: 320,
    play: async (ctx) => {
      await press(ctx.canvasElement, "All 100");
      await fits("€12,346", "Category 99 and everything")(ctx);
    },
  },
);

/** A category called the same as everything fixed is "Other bills". */
export const OtherBills = story(
  { ...LIST, count: 10, group: "categories-bills" },
  {
    hass: withTable((_, table) => ({
      ...table,
      rows: table.rows.map((row) =>
        row.category === "utilities" ? { ...row, label: "Fixed costs" } : row,
      ),
    })),
    play: async (ctx) => {
      await shows("Other bills €151")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("Fixed costs");
    },
  },
);

/** Loading. */
export const Loading = story(
  { ...LIST, count: 7, group: "categories-loading" },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...LIST, count: 5, group: "categories-empty" },
  {
    hass: withTable((_, table) => ({ ...table, columns: [] })),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(LIST, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
