import { householdHass, NO_SPENDING, socketHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Category List",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Where did it go? The categories of the month the Past page shows, largest first, each against its usual in a word. A category opens its shops and months; the buttons open every category, the month-by-month table and the month's payments. `fibbers-bank-breakdown` shows this card. Invented household.",
      },
    },
  },
};

const LIST = { type: "custom:fibbers-category-list" };

/** Filled: February 2031, six of eight categories. */
export const Filled = story(LIST, {
  hass: householdHass(),
  play: shows(
    "Where did it go?",
    "February 2031",
    "Rent",
    "Groceries",
    "€692",
    "above usual",
    "All 8 categories",
    "Month-by-month table",
    "All payments",
  ),
});

/** The old name still shows this card. */
export const OldName = story(
  { type: "custom:fibbers-bank-breakdown", preset: "deze_periode" },
  { hass: householdHass(), play: shows("Where did it go?") },
);

/** By pay period. */
export const ByPeriod = story(
  { ...LIST, basis: "period", group: "periods" },
  { hass: householdHass(), play: shows("From 25 Jan") },
);

/** Loading. */
export const Loading = story(
  { ...LIST, count: 7, group: "loading" },
  { hass: socketHass(() => new Promise(() => {})), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...LIST, count: 5, group: "empty" },
  {
    hass: socketHass(() => Promise.resolve(NO_SPENDING)),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(LIST, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
