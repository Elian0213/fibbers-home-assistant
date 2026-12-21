import { householdHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Accounts",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What is on each account? A tile per bank account with its balance, from Fibbers Bridge's balance sensors (every one, or the `accounts` you name); a tile opens the account's payments. Then the savings, with how many savings accounts the bridge knows. Invented household.",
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
