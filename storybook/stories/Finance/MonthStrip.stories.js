import { householdHass, NO_SPENDING, socketHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Month Strip",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Which months were heavy? A bar per month of what was spent, red above usual and green below as Fibbers Bridge's spending table flags them, with what went to savings on top. Tapping a month shows it on every Past card of the same `group`. Invented household, March 2030 to March 2031.",
      },
    },
  },
};

const STRIP = { type: "custom:fibbers-month-strip" };

// A story that must not get the page's cached table asks another count, in a
// group of its own, over a socket of its own.

/** Filled: thirteen months, the last complete one shown. */
export const Filled = story(STRIP, {
  hass: householdHass(),
  play: shows(
    "Which months were heavy?",
    "A usual month is about €2,290",
    "Feb",
    "2.9k",
    "Above usual",
  ),
});

/** By pay period instead of calendar month. */
export const ByPeriod = story(
  { ...STRIP, basis: "period", group: "periods" },
  { hass: householdHass(), play: shows("25 Jan") },
);

/** Loading: the bridge has not answered yet. */
export const Loading = story(
  { ...STRIP, count: 7, group: "loading" },
  { hass: socketHass(() => new Promise(() => {})), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...STRIP, count: 5, group: "empty" },
  {
    hass: socketHass(() => Promise.resolve(NO_SPENDING)),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(STRIP, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

/** fibbers-savings-history is an alias of this card. */
export const OldSavingsHistory = story(
  { type: "custom:fibbers-savings-history" },
  { hass: householdHass(), play: shows("Which months were heavy?") },
);
