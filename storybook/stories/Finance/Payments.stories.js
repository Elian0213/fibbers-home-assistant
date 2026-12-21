import { householdHass, socketHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Payments Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The payments dialog: every payment of a month, or of one category in it, newest first under a heading per day, 25 at a time. From Fibbers Bridge's `bank_transactions`, admin only. Invented household.",
      },
    },
  },
};

const FEBRUARY = {
  type: "custom:fibbers-finance-payments",
  start: "2031-02-01",
  end: "2031-02-28",
};

/** A whole month: more than 25 payments, so "Load more". */
export const Month = story(FEBRUARY, {
  hass: householdHass(),
  play: shows("Fri 28 Feb", "Fuel Stop", "−€43.75", "25 of 26", "Load more"),
});

/** One category of the month. */
export const OneCategory = story(
  { ...FEBRUARY, category: "groceries" },
  {
    hass: householdHass(),
    play: shows("Fresh Corner", "Groceries · Joint"),
  },
);

/** Loading. */
export const Loading = story(
  { ...FEBRUARY, start: "2031-01-01", end: "2031-01-31" },
  { hass: socketHass(() => new Promise(() => {})), play: shows("Loading…") },
);

/** Empty: nothing was paid. */
export const Empty = story(
  { ...FEBRUARY, start: "2029-01-01", end: "2029-01-31" },
  { hass: householdHass(), play: shows("No payments in this period.") },
);

/** Not an admin. */
export const NotAdmin = story(
  { ...FEBRUARY, start: "2030-12-01", end: "2030-12-31" },
  {
    hass: socketHass(() =>
      // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
      Promise.reject({ code: "unauthorized", message: "Unauthorized" }),
    ),
    play: shows("Only a Home Assistant admin can see this."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(FEBRUARY, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
