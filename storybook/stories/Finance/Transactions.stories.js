import { householdHass } from "../../src/household.js";
import { deepText, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Transactions",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'What was paid lately? The newest payments of the bank accounts, from the payments each balance sensor carries (the newest 25 per account), with chips for one account, money in or transfers and a search box. An admin taps a payment to change its category; "Show all payments" opens the payments dialog for the same accounts. Invented household.',
      },
    },
  },
};

const ACCOUNTS = [
  { name: "Joint", entity: "sensor.examplebank_joint_balance" },
  { name: "Sam", entity: "sensor.examplebank_sam_balance" },
  { name: "Robin", entity: "sensor.examplebank_robin_balance" },
];

const TRANSACTIONS = {
  type: "custom:fibbers-transactions",
  accounts: ACCOUNTS,
};

/** Filled: the newest eight of three accounts; an admin may change them. */
export const Filled = story(TRANSACTIONS, {
  hass: householdHass(),
  play: shows(
    "What was paid lately?",
    "All",
    "Robin",
    "Transfers",
    "3 Mar",
    "tap to change",
    "Show all payments",
  ),
});

/** One account's chip. */
export const OneAccount = story(TRANSACTIONS, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Robin");
    await shows(
      "To Joint",
      "Transfer · Robin",
      "Northwind Ltd",
      "+€2,400.00",
    )(ctx);
  },
});

/** Someone who is not an admin sees the payments, not the change. */
export const NotAdmin = story(TRANSACTIONS, {
  hass: { ...householdHass(), user: { name: "Robin", is_admin: false } },
  play: async (ctx) => {
    await shows("What was paid lately?")(ctx);
    if (deepText(ctx.canvasElement).includes("tap to change"))
      throw new globalThis.Error("a non-admin is offered a change");
  },
});

/** An older config (limit 50, a table view) still works. */
export const OlderConfig = story(
  { ...TRANSACTIONS, limit: 50, default_view: "table", title: "Payments" },
  { hass: householdHass(), play: shows("What was paid lately?") },
);

/** Loading: the bank hasn't been read since Home Assistant started. */
export const Loading = story(TRANSACTIONS, {
  hass: householdHass(
    Object.fromEntries(ACCOUNTS.map((a) => [a.entity, ["unknown", {}]])),
  ),
  play: shows("Loading…"),
});

/** Empty: no bank connected. */
export const Empty = story(
  { type: "custom:fibbers-transactions" },
  {
    hass: householdHass(
      Object.fromEntries(ACCOUNTS.map((a) => [a.entity, null])),
    ),
    play: shows("No bank accounts found."),
  },
);

/** Error: a named sensor doesn't exist. */
export const Error = story(
  {
    ...TRANSACTIONS,
    accounts: [{ name: "Old", entity: "sensor.examplebank_old_balance" }],
  },
  {
    hass: householdHass(),
    play: shows("sensor.examplebank_old_balance wasn't found"),
  },
);
