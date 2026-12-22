import { expect } from "storybook/test";

import { householdHass } from "../../src/household.js";
import { deepText, shows } from "../../src/shows.js";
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

const ADVICE = [
  { key: "save_on_payday", params: { amount: 760, date: "2031-03-07" } },
  { key: "cover_fixed_costs", params: { amount: 1092, to_keep: 1092 } },
  { key: "max_per_day", params: { amount: 29, date: "2031-03-20" } },
];

/** Filled: three steps. */
export const Filled = story(STEPS, {
  hass: householdHass({ [ID]: ["almost", { signals: [], advice: ADVICE }] }),
  play: shows(
    "Move €760 to savings",
    "Add €1,092 for the fixed costs",
    "Spend at most €29 a day",
  ),
});

/** This period's share for the goal comes before the next payday's. */
export const SaveThisPeriod = story(STEPS, {
  hass: householdHass({
    [ID]: [
      "almost",
      {
        signals: [],
        advice: [
          {
            key: "save_this_period",
            params: { amount: 380, date: "2031-03-07" },
          },
          {
            key: "save_on_payday",
            params: { amount: 760, date: "2031-03-21" },
          },
        ],
      },
    ],
  }),
  play: shows("Move €380 to savings this period", "7 Mar", "Move €760"),
});

/** Advice from a newer bridge that this version has no words for is left out. */
export const UnknownAdvice = story(STEPS, {
  hass: householdHass({
    [ID]: [
      "almost",
      {
        signals: [],
        advice: [
          { key: "brand_new_advice", params: {} },
          { key: "max_per_day", params: { amount: 29, date: "2031-03-20" } },
        ],
      },
    ],
  }),
  play: async (ctx) => {
    await shows("Spend at most €29 a day")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toMatch(/brand.new/i);
  },
});

/** Loading. */
export const Loading = story(STEPS, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no advice, nothing to do. */
export const Empty = story(STEPS, {
  hass: householdHass({ [ID]: ["good", { signals: [], advice: [] }] }),
  play: shows("Nothing needs doing right now."),
});

/** Error: the sensor is unavailable. */
export const Error = story(STEPS, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
