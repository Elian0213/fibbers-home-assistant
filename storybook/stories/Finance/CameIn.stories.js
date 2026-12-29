import { answering, householdHass, refused } from "../../src/household.js";
import { fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Came In Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What came in during one month: a row per sender, or every payment, and the last six months as bars. Only an admin sees the senders. Invented household.",
      },
    },
  },
};

const INCOME = {
  type: "custom:fibbers-finance-income",
  start: "2031-02-01",
  end: "2031-02-28",
};

const JANUARY = { start: "2031-01-01", end: "2031-01-31" };

/** Filled: one row for a sender who paid into two accounts. */
export const Filled = story(INCOME, {
  hass: householdHass(),
  play: shows(
    "+€3,881 came in. That is €32 less than usual.",
    "Where it came from",
    "Northwind Ltd Fri 28 Feb, Robin +€1,960.00",
    "Tax Office 2 payments, Sam, Robin +€174.00",
    "Last six months",
    "usual, €3,912",
  ),
});

/** Every payment in place of the senders, and back. */
export const EveryPayment = story(INCOME, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "See these 5 payments");
    await shows("Every payment", "Tax Office Thu 20 Feb, Sam +€87.00")(ctx);
    await press(ctx.canvasElement, "Where it came from");
    await shows("2 payments, Sam, Robin")(ctx);
  },
});

const payments = (count, over = {}) =>
  answering({
    bank_transactions: (_, { transactions: [first] }) => ({
      transactions: Array.from({ length: count }, (_tx, i) => ({
        ...first,
        ...over,
        id: `income-${i}`,
        date: "2031-01-20",
        kind: "income",
        title: `Sender ${i} with a name that goes on and on`,
        counterparty: `Sender ${i} with a name that goes on and on`,
        amount: 12345.67,
      })),
      has_more: false,
    }),
  });

/** A hundred senders with long names, 25 at a time. */
export const ManySenders = story(
  { ...INCOME, ...JANUARY },
  {
    hass: householdHass({}, { send: payments(100) }),
    width: 320,
    sheet: true,
    play: fits("Sender 24 with", "+€12,345.67", "25 of 100"),
  },
);

/** Nothing came in. */
export const Nothing = story(
  { ...INCOME, start: "2030-12-01", end: "2030-12-31" },
  {
    hass: householdHass({}, { send: payments(0) }),
    play: shows("No income in this month.", "Last six months"),
  },
);

/** Someone who is not an admin sees only the months. */
export const NotAdmin = story(
  { ...INCOME, start: "2030-11-01", end: "2030-11-30" },
  {
    hass: householdHass(
      {},
      { send: answering({ bank_transactions: refused }) },
    ),
    play: shows("Only a Home Assistant admin can see this.", "Last six months"),
  },
);

/** The months can't be read: what came in is still there. */
export const WithoutMonths = story(
  { ...INCOME, count: 9 },
  {
    hass: householdHass({}, { send: answering({ spending_table: refused }) }),
    play: shows(
      "Northwind Ltd Fri 28 Feb, Robin",
      "Only a Home Assistant admin",
    ),
  },
);
