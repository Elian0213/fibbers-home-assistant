import { expect } from "storybook/test";

import { answering, householdHass, refused } from "../../src/household.js";
import { deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Savings Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What was saved per month next to what the plan needs, and the money that went in and out: a row per month that unfolds to its moves. Someone who is not an admin sees the totals per month. Invented household.",
      },
    },
  },
};

const SAVINGS = { type: "custom:fibbers-finance-savings" };
const SENSOR = "sensor.household_savings";

/** Filled: the longer view, then the months; December has a transfer each way. */
export const Filled = story(SAVINGS, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "€288 a month on average. The plan needs €600",
      "what the plan needs, €600",
      "Month by month now €7,450",
      "February 2031 Moved on Wed 26 Feb +€1,000",
      "December 2030 €650.00 in, €200.00 out, taken out once +€450",
      "At €288 a month we reach €12,000 on 21 June 2032, not 30 September 2031.",
    )(ctx);
    // A month unfolds to its moves.
    await press(ctx.canvasElement, "December 2030");
    await shows("Trip pot Fri 27 Dec, to Joint −€200.00")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Worked out");
  },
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
  play: async (ctx) => {
    await press(ctx.canvasElement, "January 2031");
    await fits(
      "−€1,234,567",
      "taken out 100 times",
      "−€12,345.67",
      "to The joint account",
    )(ctx);
  },
});

const { attributes: ATTRS } = householdHass().states[SENSOR];

/** An older bridge: without what was saved per pay period. */
export const OlderBridge = story(SAVINGS, {
  hass: householdHass({
    ...syncedAt(3),
    [SENSOR]: [
      "7450",
      { ...ATTRS, outlook: { ...ATTRS.outlook, habits: undefined } },
    ],
  }),
  play: async (ctx) => {
    await shows("Month by month")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("on average");
    await expect(text).not.toContain("we reach");
  },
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

const sensorWith = (patch) => {
  const { state, attributes } = householdHass().states[SENSOR];
  return { [SENSOR]: [state, { ...attributes, ...patch }] };
};

/** The bank doesn't give the balance of the savings: how it is known. */
export const FromTransfers = story(SAVINGS, {
  hass: householdHass(sensorWith({ balance_source: "transfers" })),
  width: 360,
  sheet: true,
  play: fits(
    "Worked out from your transfers, not read from the bank.",
    "February 2031",
  ),
});

/** Someone who is not an admin sees the totals of the savings sensor. */
export const NotAdmin = story(SAVINGS, {
  hass: householdHass(syncedAt(3), {
    send: answering({ bank_accounts: refused }),
  }),
  play: shows(
    "Only a Home Assistant admin can see this.",
    "€288 a month on average.",
    "February 2031 €1,000.00 in, €0.00 out +€1,000",
    "July 2030 €0.00 in, €200.00 out, taken out once −€200",
  ),
});
