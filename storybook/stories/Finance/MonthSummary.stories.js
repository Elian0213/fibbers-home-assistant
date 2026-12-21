import { householdHass, NO_SPENDING, socketHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Month Summary",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What happened in that month? A verdict and three figures, each against usual in words. Previous and next move every Past card of the same `group`. What came in is known per pay period only (`basis: period`, admin). Invented household.",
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
    "Came in Not known yet Known per pay period only",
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
