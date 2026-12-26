import { expect } from "storybook/test";

import { answering, householdHass, refused } from "../../src/household.js";
import { deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Savings Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Where the savings end on the goal date as we spend now, on usual days and by the plan, and what was really saved per pay period. Then the money that went in and out, a section per month with what was kept. Someone who is not an admin sees only the totals. Invented household.",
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
      "On 30 September 2031",
      "With your usual day €90.00 a day, €4,921 short of the goal €7,079",
      "At your pace since payday €92.80 a day, €5,512 short of the goal €6,488",
      "To end exactly on the goal €66.68 a day on average €12,000",
      "Saved per pay period, on average €287.50",
      "At that pace the goal is reached on 21 June 2032.",
      "February 2031 Kept +€1,000.00 €1,000.00 in, €0.00 out",
      "Trip pot Wed 26 Feb, from Joint +€1,000.00",
      "December 2030 Kept +€450.00 €650.00 in, €200.00 out, taken out once",
      "Trip pot Fri 27 Dec, to Joint −€200.00",
    )(ctx);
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
  play: fits(
    "−€1,234,567.00",
    "taken out 100 times",
    "−€12,345.67",
    "to The joint account",
  ),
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
    await shows("To end exactly on the goal")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("on average €");
    await expect(text).not.toContain("At that pace");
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

/** More is saved than is missing: the plan ends above the goal. */
export const PlanAboveTheGoal = story(SAVINGS, {
  hass: householdHass(
    sensorWith({
      outlook: {
        ...householdHass().states[SENSOR].attributes.outlook,
        plan: { per_day: 50, projected: 12500, difference: 500 },
      },
    }),
  ),
  play: shows("Keeping to the plan €50.00 a day, €500 above the goal €12,500"),
});

/** Someone who is not an admin sees the totals of the savings sensor. */
export const NotAdmin = story(SAVINGS, {
  hass: householdHass(syncedAt(3), {
    send: answering({ bank_accounts: refused }),
  }),
  play: shows(
    "Only a Home Assistant admin can see this.",
    "To end exactly on the goal",
    "February 2031 €1,000.00 in, €0.00 out +€1,000.00",
    "July 2030 €0.00 in, €200.00 out, taken out once −€200.00",
  ),
});
