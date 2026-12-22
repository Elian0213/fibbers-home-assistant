import { expect } from "storybook/test";

import { answering, householdHass, never } from "../../src/household.js";
import { deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Left Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What was left in a month, as a sum: what came in, minus what was spent and moved to savings. Money paid back and other savings pots only when there was any. Invented household.",
      },
    },
  },
};

const LEFT = {
  type: "custom:fibbers-finance-left",
  start: "2031-02-01",
  end: "2031-02-28",
};

/** Filled: February 2031, with a refund and a transfer to another pot. */
export const Filled = story(LEFT, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "Came in +€3,880.50",
      "Paid back +€24.95",
      "Spent −€2,152.17",
      "Savings −€1,000.00",
      "Other savings pots −€7.00",
      "Left €746.28",
    )(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Fixed costs");
  },
});

/** A month without either has no line for them. */
export const OnlyTheUsual = story(
  { ...LEFT, start: "2031-01-01", end: "2031-01-31" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Came in +€3,844.00", "Left €2,068.00")(ctx);
      const text = deepText(ctx.canvasElement);
      await expect(text).not.toMatch(/Paid back|Other savings pots/);
    },
  },
);

const february = (change) =>
  householdHass(
    {},
    {
      send: answering({
        spending_table: (_, table) => {
          const i = table.columns.length - 2;
          const { lines, values } = table.left;
          Object.assign(lines, change(lines, i));
          values[i] = Object.values(lines).reduce((sum, v) => sum + v[i], 0);
          return table;
        },
      }),
    },
  );

const set = (values, i, value) => values.map((v, at) => (at === i ? value : v));

/** February's rent was paid on 1 March: spent less here than on the page. */
export const PaidOnAnotherDay = story(
  { ...LEFT, count: 12 },
  {
    hass: february(({ spent }, i) => ({ spent: set(spent, i, -1307.17) })),
    play: shows(
      "Spent −€1,307.17",
      "Left €1,591.28",
      "Fixed costs count here on the day they were paid.",
    ),
  },
);

/** Less than nothing left, on the narrowest phone in Dutch. */
export const Narrow = {
  ...story(
    { ...LEFT, count: 11 },
    {
      hass: february(({ other_pots: pots }, i) => ({
        other_pots: set(pots, i, -1234567.89),
      })),
      width: 320,
      sheet: true,
      play: fits("−€ 1.234.567,89", "Over −€ 1.233.814,61"),
    },
  ),
  globals: { language: "nl" },
};

/** Loading. */
export const Loading = story(
  { ...LEFT, count: 7 },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Error: without Fibbers Bridge. */
export const Error = story(LEFT, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
