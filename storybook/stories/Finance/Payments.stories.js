import { expect, waitFor } from "storybook/test";

import {
  answering,
  householdHass,
  never,
  refused,
  sync,
} from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Payments Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Payments newest first under a heading per day, 25 at a time, with tabs for money out, money in and transfers, and a search field when there are more than 25. One or more accounts' payments (`transactions`, any user), or those of a period, of a line of the day budget's sum or behind a question (`bank_transactions`, admin only). Invented household.",
      },
    },
  },
};

const PAYMENTS = { type: "custom:fibbers-finance-payments" };
const FEBRUARY = { ...PAYMENTS, start: "2031-02-01", end: "2031-02-28" };

// The answers are shared by command: a story with its own needs a bank that
// synced at another moment.
const bridge = (minutes, bankTransactions) =>
  householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, minutes) },
    { send: answering({ bank_transactions: bankTransactions }) },
  );

const rows = (canvasElement) =>
  deepAll(canvasElement, "section > div:last-child > *");

/** A whole month: 25 payments, then the rest. */
export const Month = story(FEBRUARY, {
  hass: householdHass(),
  play: async (ctx) => {
    // What has a time comes first, then what the bank gives none for.
    await shows(
      "Fri 28 Feb −€77.18 spent",
      "Fresh Corner Groceries, Joint −€46.18 Northwind Ltd Income, Robin",
    )(ctx);
    await expect(rows(ctx.canvasElement)).toHaveLength(25);
    await press(ctx.canvasElement, "Show earlier days");
    await waitFor(() => expect(rows(ctx.canvasElement)).toHaveLength(43));
    await expect(deepText(ctx.canvasElement)).not.toContain(
      "Show earlier days",
    );
  },
});

/** One category of the month. */
export const OneCategory = story(
  { ...FEBRUARY, category: "groceries" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Fresh Corner Groceries, Joint")(ctx);
      await expect(deepText(ctx.canvasElement)).not.toContain("Metro Card");
    },
  },
);

/** The payments behind a question: no tabs, there is one kind. */
export const Question = story(
  { ...PAYMENTS, question: "q1" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Rainy Fund Transfer, Joint −€60.00")(ctx);
      await expect(
        deepAll(ctx.canvasElement, "button[aria-pressed]"),
      ).toHaveLength(0);
    },
  },
);

const lineAsked = [];

/** A line of the day budget's sum: the bridge picks its payments. */
export const Line = story(
  { ...FEBRUARY, line: "allowance", person: "Sam", name: "zorgtoeslag" },
  {
    hass: bridge(1, (params, answer) => {
      lineAsked.push(params);
      return { ...answer, transactions: answer.transactions.slice(0, 1) };
    }),
    play: async (ctx) => {
      await shows("Northwind Ltd")(ctx);
      await expect(lineAsked[0]).toMatchObject({
        line: "allowance",
        person: "Sam",
        name: "zorgtoeslag",
      });
    },
  },
);

/** One account; older payments are at the bank. */
export const OneAccount = story(
  { ...PAYMENTS, accounts: ["sensor.examplebank_robin_balance"] },
  {
    hass: householdHass(),
    play: shows(
      "Gadget Hub Refund, Robin +€24.95",
      "Older payments are in your bank's app.",
    ),
  },
);

/** Two accounts together, starting on money in. */
export const MoneyIn = story(
  {
    ...PAYMENTS,
    accounts: [
      "sensor.examplebank_joint_balance",
      "sensor.examplebank_robin_balance",
    ],
    filter: "in",
  },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Tax Office Income, Robin +€87.00")(ctx);
      await expect(deepText(ctx.canvasElement)).not.toContain("Metro Card");
    },
  },
);

/** A search from the start, as a question about a shop opens it. */
export const Searched = story(
  { ...FEBRUARY, search: "Climb Hall" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Climb Hall Hobbies")(ctx);
      await expect(deepText(ctx.canvasElement)).not.toContain("Fresh Corner");
    },
  },
);

const many = (_, { transactions: [first] }) => ({
  transactions: Array.from({ length: 100 }, (_tx, i) => ({
    ...first,
    id: `large-${i}`,
    title: "The Furniture Shop at the End of the Street",
    category: "home",
    category_label: "Things for the house and the garden",
    amount: -12345.67,
    kind: "expense",
    account: "The joint account of the whole household",
  })),
  has_more: true,
});

/** A hundred payments with long names and large amounts, at 320 px. */
export const Narrow = story(FEBRUARY, {
  hass: bridge(2, many),
  width: 320,
  sheet: true,
  play: async (ctx) => {
    await shows("−€12,345.67")(ctx);
    for (const shown of [50, 75, 100]) {
      await press(ctx.canvasElement, "Show earlier days");

      await waitFor(() => expect(rows(ctx.canvasElement)).toHaveLength(shown));
    }
    await fits("Furniture Shop", "Older payments are in your bank's app.")(ctx);
  },
});

/** Loading. */
export const Loading = story(FEBRUARY, {
  hass: bridge(3, never),
  play: shows("Loading…"),
});

/** Empty: nothing was paid. */
export const Empty = story(
  { ...FEBRUARY, start: "2029-01-01", end: "2029-01-31" },
  { hass: householdHass(), play: shows("No payments to show.") },
);

/** Not an admin. */
export const NotAdmin = story(FEBRUARY, {
  hass: bridge(4, refused),
  play: shows("Only a Home Assistant admin can see this."),
});

/** Error: without Fibbers Bridge. */
export const Error = story(FEBRUARY, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
