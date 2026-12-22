import { householdHass, NO_SPENDING, socketHass } from "../../src/household.js";
import { deepAll, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Month Summary",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What happened in that month? A verdict and three figures, each against usual in words. Previous and next move every Past card of the same `group`. Invented household.",
      },
    },
  },
};

const SUMMARY = { type: "custom:fibbers-month-summary" };

/** Filled: February 2031, a heavy month with nothing saved. */
export const Filled = story(SUMMARY, {
  hass: householdHass(),
  play: shows(
    "What happened in February 2031?",
    "A heavy month",
    "Came in €3,670 about usual",
    "Spent €2,889 above usual",
    "Saved €0 below usual",
  ),
});

/** By pay period: what came in is known. */
export const ByPeriod = story(
  { ...SUMMARY, basis: "period", group: "periods" },
  { hass: householdHass(), play: shows("From 25 Jan", "Came in €3,670") },
);

/** Loading. */
export const Loading = story(
  { ...SUMMARY, count: 7, group: "loading" },
  { hass: socketHass(() => new Promise(() => {})), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...SUMMARY, count: 5, group: "empty" },
  {
    hass: socketHass(() => Promise.resolve(NO_SPENDING)),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(SUMMARY, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

/** Tapping "Came in" opens where it came from. */
export const OpensIncome = story(
  { ...SUMMARY, group: "opens-income" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await press(ctx.canvasElement, "Came in");
      await shows(
        "Came in: €3,670",
        "Who it came from",
        "Northwind Ltd",
      )({
        canvasElement: document.body,
      });
      deepAll(
        document.body,
        "[role=dialog] button[aria-label=Close]",
      )[0].click();
    },
  },
);

const INCOME = {
  type: "custom:fibbers-finance-income",
  start: "2031-02-01",
  end: "2031-02-28",
};

/** The income dialog: the senders of February and the months against usual. */
export const IncomeDialog = story(INCOME, {
  hass: householdHass(),
  play: shows(
    "Who it came from",
    "Northwind Ltd",
    "€2,400",
    "Robin",
    "Harbor Café",
    "Month by month",
    "February 2031",
  ),
});

/** A sender who paid twice, sent double by an account linked to two banks. */
export const IncomeDialogTwoPayments = story(
  { ...INCOME, start: "2030-12-01", end: "2030-12-31", count: 11 },
  {
    hass: socketHass((msg) => {
      if (msg.type !== "fibbers_bridge/bank_transactions")
        return householdHass().connection.sendMessagePromise(msg);
      const pay = (id, date, amount) => ({
        id,
        date,
        time: null,
        amount,
        currency: "EUR",
        title: "Northwind Ltd",
        counterparty: "Northwind Ltd",
        description: "",
        note: null,
        category: null,
        category_label: null,
        category_source: null,
        kind: "income",
        transfer_account: null,
        account: "Robin",
      });
      const both = [
        pay("salary", "2030-12-20", 2400),
        pay("bonus", "2030-12-12", 600),
      ];
      return Promise.resolve({
        transactions: [...both, ...both],
        has_more: false,
      });
    }),
    play: shows("€3,000", "2 payments · Robin", "Every payment", "+€600.00"),
  },
);

/** The income dialog for someone who is not an admin: only the months. */
export const IncomeDialogNotAdmin = story(
  { ...INCOME, start: "2031-01-01", end: "2031-01-31", count: 12 },
  {
    hass: socketHass((msg) =>
      msg.type === "fibbers_bridge/bank_transactions"
        ? // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
          Promise.reject({ code: "unauthorized", message: "Unauthorized" })
        : householdHass().connection.sendMessagePromise(msg),
    ),
    play: shows("Only a Home Assistant admin can see this.", "Month by month"),
  },
);
