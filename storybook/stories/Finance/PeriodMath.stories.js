import { dayBudgetAttrs, householdHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Period Math",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What does a normal pay period leave? The next period line by line, from the day budget sensor's `next_period`; from a bridge without it, every line says it is not known yet instead of being added up in the card. Invented household.",
      },
    },
  },
};

const MATH = { type: "custom:fibbers-period-math" };
const ID = "sensor.household_day_budget";

/** Filled: what the next period brings and leaves. */
export const Filled = story(MATH, {
  hass: householdHass(),
  play: shows(
    "What does a normal pay period leave?",
    "from 21 Mar",
    "Comes in €3,670",
    "Bills −€1,650",
    "To savings −€760",
    "Free to spend €1,260",
  ),
});

/** Fibbers Bridge 0.10.0 doesn't report the next period. */
export const OlderBridge = story(MATH, {
  hass: householdHass({ [ID]: ["26", dayBudgetAttrs({ flow: false })] }),
  play: shows(
    "Comes in Not known yet",
    "Fibbers Bridge does not report this yet.",
  ),
});

/** Loading. */
export const Loading = story(MATH, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Error. */
export const Error = story(MATH, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
