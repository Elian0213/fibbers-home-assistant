import { householdHass, NO_SPENDING, socketHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Month Table Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The month-table dialog: every category month by month, coloured when Fibbers Bridge calls a month above or below usual, the usual month at the end, the total and the savings beneath. It opens in the wide dialog and scrolls sideways on a phone. Invented household.",
      },
    },
  },
};

const TABLE = { type: "custom:fibbers-finance-month-table" };

/** Filled: thirteen months. */
export const Filled = story(TABLE, {
  hass: householdHass(),
  play: shows(
    "Category",
    "Mar",
    "Usual",
    "Groceries",
    "€692",
    "Total",
    "To savings",
  ),
});

/** Loading. */
export const Loading = story(
  { ...TABLE, count: 7 },
  { hass: socketHass(() => new Promise(() => {})), play: shows("Loading…") },
);

/** Empty. */
export const Empty = story(
  { ...TABLE, count: 5 },
  {
    hass: socketHass(() => Promise.resolve(NO_SPENDING)),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(TABLE, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
