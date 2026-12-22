import { expect } from "storybook/test";

import { answering, householdHass, never } from "../../src/household.js";
import { deepAll, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Standouts",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The month the Past page shows compared with usual: up to three categories Fibbers Bridge flags above or below usual, and the savings when they stand out. Each opens its window. Invented household.",
      },
    },
  },
};

const STANDOUTS = { type: "custom:fibbers-standouts" };

const withTable = (change) =>
  householdHass({}, { send: answering({ spending_table: change }) });

/** Filled: February 2031. */
export const Filled = story(STANDOUTS, {
  hass: householdHass(),
  play: shows(
    "Compared with usual",
    "Shopping +€85",
    "Eating out +€43",
    "Hobbies −€26",
    "Savings +€662",
  ),
});

/** By pay period. */
export const ByPeriod = story(
  { ...STANDOUTS, basis: "period", group: "standouts-periods" },
  { hass: householdHass(), play: shows("Shopping") },
);

const usualLine = (line) => ({
  ...line,
  flags: line.flags.map(() => "normal"),
});

/** A month in which everything was about usual. */
export const NothingStoodOut = story(
  { ...STANDOUTS, count: 12, group: "standouts-none" },
  {
    hass: withTable((_, table) => ({
      ...table,
      rows: table.rows.map(usualLine),
      savings: usualLine(table.savings),
    })),
    play: shows("Nothing stood out this month."),
  },
);

/** A flag that the whole euros on the screen don't show is left out. */
export const SameEuros = story(
  { ...STANDOUTS, count: 10, group: "standouts-same" },
  {
    hass: withTable((_, table) => ({
      ...table,
      rows: table.rows.map((row) => ({
        ...row,
        values: row.values.map(() => 100.4),
        flags: row.flags.map(() => "above"),
        average: row.category === "hobbies" ? 60 : 99.6,
      })),
      savings: usualLine(table.savings),
    })),
    play: async (ctx) => {
      await shows("Hobbies +€40")(ctx);
      await expect(deepAll(ctx.canvasElement, "li")).toHaveLength(1);
    },
  },
);

/** The running month has no usual to compare with. */
export const StillRunning = story(
  { ...STANDOUTS, count: 1, group: "standouts-running" },
  { hass: householdHass(), play: shows("This month is still running") },
);

/** Long names and large amounts on the narrowest phone. */
export const LongNames = story(
  { ...STANDOUTS, count: 11, group: "standouts-long" },
  {
    hass: withTable((_, table) => ({
      ...table,
      rows: table.rows.map((row) => ({
        ...row,
        label: `${row.label} and everything else that belongs to it`,
        values: row.values.map(() => 0.01),
        flags: row.flags.map(() => "below"),
        average: 12345.67,
      })),
    })),
    width: 320,
    play: fits("and everything else that belongs to it", "−€12,346"),
  },
);

/** Loading. */
export const Loading = story(
  { ...STANDOUTS, count: 7, group: "standouts-loading" },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...STANDOUTS, count: 5, group: "standouts-empty" },
  {
    hass: withTable((_, table) => ({ ...table, columns: [] })),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(STANDOUTS, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

/** A line opens its category. */
export const OpensCategory = story(
  { ...STANDOUTS, group: "standouts-opens" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await press(ctx.canvasElement, "Eating out");
      await shows(
        "€171.35 on eating out",
        "February 2031, €43 more than usual",
      )({ canvasElement: document.body });
      const [close] = deepAll(document.body, "[role=dialog] button");
      close.click();
    },
  },
);
