import { expect } from "storybook/test";
import { answering, householdHass, refused } from "../../src/household.js";
import { deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Category Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "One category: the shops it went to in the month shown, what it took in the last six months, and a way to its payments. Only an admin sees the shops and the payments. Invented household.",
      },
    },
  },
};

const EATING_OUT = {
  type: "custom:fibbers-finance-category",
  category: "eating_out",
  start: "2031-02-01",
  end: "2031-02-28",
};

/** Filled: eating out in February. */
export const Filled = story(EATING_OUT, {
  hass: householdHass(),
  play: shows(
    "Where it went",
    "Noodle Bar 5 payments €78.20",
    "Last six months",
    "usually €128",
    "↑171",
    "Show these payments",
  ),
});

/** A month's arrow is left out when its whole euros are the usual. */
export const SameEuros = story(
  { ...EATING_OUT, count: 12 },
  {
    hass: householdHass(
      {},
      {
        send: answering({
          spending_table: (_, table) => ({
            ...table,
            rows: table.rows.map((row) => ({ ...row, average: 171.4 })),
          }),
        }),
      },
    ),
    play: async (ctx) => {
      await shows("usually €171", "171")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("↑171");
    },
  },
);

const shops = (rows) =>
  householdHass(
    {},
    { send: answering({ bank_query: (_, answer) => ({ ...answer, rows }) }) },
  );

/** Long shop names and large amounts on the narrowest phone. */
export const LongNames = story(
  { ...EATING_OUT, start: "2031-01-01", end: "2031-01-31" },
  {
    hass: shops([
      {
        key: { shop: "The Noodle Bar on the corner of the very long street" },
        total: 12345.67,
        count: 1,
      },
    ]),
    width: 320,
    sheet: true,
    play: fits("The Noodle Bar on the corner", "1 payment", "€12,345.67"),
  },
);

/** No payments: no shops, and no way to them. */
export const NoPayments = story(
  { ...EATING_OUT, start: "2030-12-01", end: "2030-12-31" },
  {
    hass: shops([]),
    play: async (ctx) => {
      await shows("No payments in this month.")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("Show these payments");
    },
  },
);

/** Someone who is not an admin sees only the months. */
export const NotAdmin = story(
  { ...EATING_OUT, start: "2030-11-01", end: "2030-11-30" },
  {
    hass: householdHass({}, { send: answering({ bank_query: refused }) }),
    play: async (ctx) => {
      await shows(
        "Only a Home Assistant admin can see this.",
        "Last six months",
      )(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("Show these payments");
    },
  },
);

/** A category the bridge doesn't know. */
export const Unknown = story(
  { ...EATING_OUT, category: "gone" },
  {
    hass: householdHass(),
    play: shows("This category is not in the spending table."),
  },
);
