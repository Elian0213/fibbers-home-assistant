import { answering, householdHass, refused } from "../../src/household.js";
import { fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Savings Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The money that went into and out of savings, a section per month with its total. Someone who is not an admin sees only the totals. Invented household.",
      },
    },
  },
};

const SAVINGS = { type: "custom:fibbers-finance-savings" };

/** Filled: December has a transfer each way. */
export const Filled = story(SAVINGS, {
  hass: householdHass(),
  play: shows(
    "February 2031 +€1,000.00",
    "Trip pot Wed 26 Feb, from Joint +€1,000.00",
    "December 2030 +€450.00",
    "Trip pot Fri 27 Dec, to Joint −€200.00",
  ),
});

// The answers are shared by command: a story with its own needs a bank
// that synced at another moment.
const syncedAt = (minutes) => ({
  "sensor.examplebank_sam_last_sync": [
    new Date(Date.now() - minutes * 60_000).toISOString(),
    { bank: "Example Bank" },
  ],
});

/** A hundred withdrawals to an account with a long name. */
export const ManyMoves = story(SAVINGS, {
  hass: householdHass(syncedAt(1), {
    send: answering({
      transactions: (_, { transactions: [first] }) => ({
        transactions: first
          ? Array.from({ length: 100 }, (_tx, i) => ({
              ...first,
              id: `move-${i}`,
              date: "2031-01-20",
              amount: 12345.67,
              account: "The joint account of the whole household together",
              kind: "transfer",
              transfer_account: "Trip pot",
            }))
          : [],
        has_more: false,
      }),
    }),
  }),
  width: 320,
  sheet: true,
  play: fits("−€1,234,567.00", "−€12,345.67", "to The joint account"),
});

/** Nothing was moved yet. */
export const Nothing = story(SAVINGS, {
  hass: householdHass(syncedAt(2), {
    send: answering({
      transactions: () => ({ transactions: [], has_more: false }),
    }),
  }),
  play: shows("No money has moved to or from savings yet."),
});

/** Someone who is not an admin sees the totals of the savings sensor. */
export const NotAdmin = story(SAVINGS, {
  hass: householdHass(syncedAt(3), {
    send: answering({ bank_accounts: refused }),
  }),
  play: shows(
    "Only a Home Assistant admin can see this.",
    "February 2031 +€1,000.00",
    "July 2030 −€200.00",
  ),
});
