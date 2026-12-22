import { householdHass, READ_LATER, socketHass } from "../../src/household.js";
import { deepAll, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Accounts",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What is on each account? A tile per bank account with its balance, from Fibbers Bridge's balance sensors (every one, or the `accounts` you name); a tile opens the account's payments. Then the savings, with how many savings accounts the bridge knows; that tile opens the money that went in and out, month by month. Invented household.",
      },
    },
  },
};

const ACCOUNTS = {
  type: "custom:fibbers-accounts",
  accounts: [
    { name: "Joint", entity: "sensor.examplebank_joint_balance" },
    { name: "Sam", entity: "sensor.examplebank_sam_balance" },
    { name: "Robin", entity: "sensor.examplebank_robin_balance" },
  ],
};

/** Filled: three accounts and the savings. */
export const Filled = story(ACCOUNTS, {
  hass: householdHass(),
  play: shows(
    "What is on each account?",
    "Joint",
    "€413",
    "Current account",
    "Robin",
    "€1,049",
    "Savings",
    "€7,450",
    "Goal account, 2 savings accounts",
  ),
});

/** The savings tile opens the money that went in and out. */
export const OpensSavings = story(ACCOUNTS, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Savings");
    await shows(
      "Savings: €7,450",
      "In and out, month by month",
      "To Trip pot",
    )({ canvasElement: document.body });
    deepAll(document.body, "[role=dialog] button[aria-label=Close]")[0].click();
  },
});

const SAVINGS = { type: "custom:fibbers-finance-savings" };

/** The savings dialog: newest first, with the total per month. */
export const SavingsDialog = story(SAVINGS, {
  hass: householdHass(),
  play: shows(
    "December 2030 +€650",
    "26 Dec Joint To Trip pot +€650.00",
    "July 2030 −€200",
    "From Trip pot",
    "€400 in, €400 out",
  ),
});

/** Someone who is not an admin: the months, without the payments. */
export const SavingsDialogNotAdmin = story(SAVINGS, {
  hass: socketHass(
    (msg) =>
      msg.type === "fibbers_bridge/bank_accounts"
        ? // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
          Promise.reject({ code: "unauthorized", message: "Unauthorized" })
        : householdHass().connection.sendMessagePromise(msg),
    READ_LATER,
  ),
  play: shows(
    "Only a Home Assistant admin can see this.",
    "December 2030",
    "€400 in, €400 out",
  ),
});

/** Without `accounts`: every balance sensor, named by Home Assistant. */
export const Found = story(
  { type: "custom:fibbers-accounts", savings: false },
  { hass: householdHass(), play: shows("Joint balance", "Sam balance") },
);

/** Loading: the bank hasn't been read since Home Assistant started. */
export const Loading = story(ACCOUNTS, {
  hass: householdHass(
    Object.fromEntries(
      ACCOUNTS.accounts.map((a) => [a.entity, ["unknown", {}]]),
    ),
  ),
  play: shows("Loading…"),
});

/** Empty: no bank connected. */
export const Empty = story(
  { type: "custom:fibbers-accounts" },
  {
    hass: householdHass(
      Object.fromEntries(ACCOUNTS.accounts.map((a) => [a.entity, null])),
    ),
    play: shows("No bank accounts found."),
  },
);

/** Error: a named sensor doesn't exist. */
export const Error = story(
  {
    ...ACCOUNTS,
    accounts: [{ name: "Old", entity: "sensor.examplebank_old_balance" }],
  },
  {
    hass: householdHass(),
    play: shows("sensor.examplebank_old_balance wasn't found"),
  },
);
