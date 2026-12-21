import { householdHass, savingsAttrs } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Period Math",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What does a normal pay period leave? Fibbers Bridge 0.10 reports only what goes to savings; the other lines say they are not known yet instead of being added up in the card. Invented household.",
      },
    },
  },
};

const MATH = { type: "custom:fibbers-period-math" };
const ID = "sensor.household_savings";

/** Filled as far as the bridge goes: the savings line. */
export const Filled = story(MATH, {
  hass: householdHass(),
  play: shows(
    "What does a normal pay period leave?",
    "from 7 Mar",
    "To savings",
    "−€760",
    "Free to spend Not known yet",
  ),
});

/** Without a goal, savings is not known either. */
export const NoGoal = story(MATH, {
  hass: householdHass({ [ID]: ["7450", savingsAttrs({ goal: false })] }),
  play: shows("To savings Not known yet"),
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
