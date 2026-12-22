import { householdHass, NO_SPENDING, socketHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Standouts",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What was different from usual? The categories Fibbers Bridge flags above or below usual in the month the Past page shows, up to three; each opens the category dialog with its months and shops. Invented household.",
      },
    },
  },
};

const STANDOUTS = { type: "custom:fibbers-standouts" };

/** Filled: February 2031, three categories above usual. */
export const Filled = story(STANDOUTS, {
  hass: householdHass(),
  play: shows(
    "What was different from usual?",
    "February 2031",
    "More than usual on Groceries",
    "€692 this month",
  ),
});

/** By pay period. */
export const ByPeriod = story(
  { ...STANDOUTS, basis: "period", group: "periods" },
  { hass: householdHass(), play: shows("From 25 Jan") },
);

/** Loading. */
export const Loading = story(
  { ...STANDOUTS, count: 7, group: "loading" },
  { hass: socketHass(() => new Promise(() => {})), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...STANDOUTS, count: 5, group: "empty" },
  {
    hass: socketHass(() => Promise.resolve(NO_SPENDING)),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(STANDOUTS, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

const GROCERIES = {
  type: "custom:fibbers-finance-category",
  category: "groceries",
  start: "2031-02-01",
  end: "2031-02-28",
};

/** The category dialog: its shops in February and its months against usual. */
export const CategoryDialog = story(GROCERIES, {
  hass: householdHass(),
  play: shows(
    "Where it went",
    "Daily Basket",
    "2 payments",
    "Month by month",
    "February 2031",
    "above usual",
  ),
});

/** The category dialog for someone who is not an admin: no shops. */
export const CategoryDialogNotAdmin = story(
  { ...GROCERIES, start: "2031-01-01", end: "2031-01-31", count: 12 },
  {
    hass: socketHass((msg) =>
      msg.type === "fibbers_bridge/bank_query"
        ? // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
          Promise.reject({ code: "unauthorized", message: "Unauthorized" })
        : householdHass().connection.sendMessagePromise(msg),
    ),
    play: shows("Only a Home Assistant admin can see this.", "Month by month"),
  },
);
