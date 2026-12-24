import { expect, waitFor } from "storybook/test";

import { ACCOUNTS, householdHass } from "../../src/household.js";
import { closeDialog, deepAll, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Accounts",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What is on each account, from Fibbers Bridge's balance sensors (every one, or the `accounts` you name), and the savings. An account opens its payments, the savings the money that went in and out. Two beside each other on a phone, all in one row from 720 px. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const CARD = { type: "custom:fibbers-accounts", accounts: ACCOUNTS };

const balance = (account, state) => ({ [account.entity]: [state, {}] });
const everyBalance = (state) =>
  Object.assign({}, ...ACCOUNTS.map((a) => balance(a, state)));

/** Filled: three accounts and the savings. */
export const Filled = story(CARD, {
  hass: householdHass(),
  play: shows(
    "Balances",
    "Joint €1,412",
    "Sam €236",
    "Robin €470",
    "Savings €7,450",
  ),
});

/** An account opens its payments. */
export const OpensPayments = story(CARD, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Robin");
    await shows(
      "Robin: €470.44 Payments",
      "Fri 28 Feb Northwind Ltd Income, Robin +€1,960.00",
    )({ canvasElement: document.body });
  },
});

/** The savings open the money that went in and out. */
export const OpensSavings = story(CARD, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Savings");
    await shows("€7,450.00 saved")({ canvasElement: document.body });
  },
});

/** Without `accounts`: every balance sensor, named by Home Assistant. */
export const Found = story(
  { type: "custom:fibbers-accounts", savings: false },
  { hass: householdHass(), play: shows("Joint €1,412", "Sam €236") },
);

/** One account the bank hasn't told about yet: nothing to open. */
export const OneUnknown = story(CARD, {
  hass: householdHass(balance(ACCOUNTS[1], "unknown")),
  play: async (ctx) => {
    await shows("Sam Not known yet")(ctx);
    await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(3);
  },
});

/** Overdrawn, with a long name, at 320 px. */
export const Narrow = story(
  {
    ...CARD,
    accounts: [
      { ...ACCOUNTS[0], name: "The joint account of the whole household" },
      ACCOUNTS[1],
    ],
  },
  {
    hass: householdHass(balance(ACCOUNTS[0], "-12345.67")),
    width: 320,
    play: fits("The joint account of the whole household", "−€12,346"),
  },
);

/** Loading: the bank hasn't been read since Home Assistant started. */
export const Loading = story(CARD, {
  hass: householdHass(everyBalance("unknown")),
  play: shows("Loading…"),
});

/** Empty: no bank connected. */
export const Empty = story(
  { type: "custom:fibbers-accounts" },
  {
    hass: { ...householdHass(), entities: {} },
    play: shows("No bank accounts found."),
  },
);

/** Error: a named sensor doesn't exist. */
export const Error = story(
  {
    ...CARD,
    accounts: [{ name: "Old", entity: "sensor.examplebank_old_balance" }],
  },
  {
    hass: householdHass(),
    play: shows("sensor.examplebank_old_balance wasn't found"),
  },
);

const COMPACT = { ...CARD, variant: "compact" };
const perRow = (el) => {
  const tops = deepAll(el, "li[data-name]").map(
    (li) => li.getBoundingClientRect().top,
  );
  return tops.filter((top) => top === tops[0]).length;
};
const inRows = (count, ...texts) => ({
  play: async (ctx) => {
    await shows(...texts)(ctx);
    await waitFor(() => expect(perRow(ctx.canvasElement)).toBe(count));
    await fits(...texts)(ctx);
  },
});

/** Compact: four small tiles beside each other, also on a phone. */
export const Compact = story(COMPACT, {
  hass: householdHass(),
  width: 374,
  parameters: { frameWidth: "410px" },
  ...inRows(4, "Joint €1,412", "Savings €7,450"),
});

/** A tile opens the same window. */
export const CompactOpens = story(COMPACT, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Robin");
    await shows("Robin: €470.44 Payments")({ canvasElement: document.body });
  },
});

/** A name that doesn't fit: two per row, never cut off. */
export const CompactLongName = story(
  {
    ...COMPACT,
    accounts: [
      { name: "Gezamenlijk", entity: ACCOUNTS[0].entity },
      ...ACCOUNTS.slice(1),
    ],
  },
  { hass: householdHass(), width: 304, ...inRows(2, "Gezamenlijk €1,412") },
);

/** More than four: two per row. */
export const CompactFive = story(
  {
    ...COMPACT,
    accounts: [...ACCOUNTS, { name: "Pot", entity: ACCOUNTS[0].entity }],
  },
  {
    hass: householdHass(),
    width: 374,
    parameters: { frameWidth: "410px" },
    ...inRows(2, "Pot €1,412"),
  },
);

/** Five digits don't fit four in a row either. */
export const CompactFiveDigits = story(COMPACT, {
  hass: householdHass(everyBalance("12345.67")),
  width: 304,
  ...inRows(2, "€12,346"),
});

/** Compact on a desktop. */
export const CompactWide = story(COMPACT, {
  hass: householdHass(),
  parameters: { frameWidth: "1100px" },
  ...inRows(4, "Joint €1,412"),
});
