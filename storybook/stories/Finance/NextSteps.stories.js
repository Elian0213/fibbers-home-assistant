import { householdHass, moneyHealthAttrs } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Next Steps",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What should we do next? Two or three steps in words, the largest amount at stake first. Until Fibbers Bridge reports next steps of its own, they come from the money health sensor's advice. Invented household.",
      },
    },
  },
};

const STEPS = { type: "custom:fibbers-next-steps" };
const ID = "sensor.household_money_health";

/** Filled: three steps. */
export const Filled = story(STEPS, {
  hass: householdHass(),
  play: shows(
    "Move €760 to savings",
    "Add €1,092 for the bills",
    "Spend at most €29 a day",
  ),
});

/** Loading. */
export const Loading = story(STEPS, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no advice, nothing to do. */
export const Empty = story(STEPS, {
  hass: householdHass({ [ID]: ["good", moneyHealthAttrs({ advice: false })] }),
  play: shows("Nothing needs doing right now."),
});

/** Error: the sensor is unavailable. */
export const Error = story(STEPS, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
