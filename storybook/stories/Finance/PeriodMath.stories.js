import { expect } from "storybook/test";

import { dayBudget, householdHass } from "../../src/household.js";
import { deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Period Math",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What a normal pay period leaves: what comes in, minus fixed costs and savings, from the day budget sensor's `next_period`. The bars compare the plan per day with what a day usually costs. Invented household.",
      },
    },
  },
};

const MATH = { type: "custom:fibbers-period-math" };
const ID = "sensor.household_day_budget";

const [LEFT, ATTRS] = dayBudget();
const withDay = (attributes) =>
  householdHass({ [ID]: [LEFT, { ...ATTRS, ...attributes }] });

/** Filled: the sum, and the plan next to a usual day. */
export const Filled = story(MATH, {
  hass: householdHass(),
  play: shows(
    "Normal pay period",
    "Comes in €3,844",
    "Fixed costs −€1,130",
    "To savings −€600",
    "Free to spend €2,114",
    "Plan €68 a day",
    "Usual €90 a day",
  ),
});

/** The fixed costs and savings take more than comes in. */
export const Short = story(MATH, {
  hass: withDay({
    next_period: {
      ...ATTRS.next_period,
      bills: 15589.67,
      free: -12345.67,
      per_day: -398.25,
    },
  }),
  width: 320,
  play: fits(
    "Fixed costs −€15,590",
    "Free to spend −€12,346",
    "Plan −€398 a day",
  ),
});

/** A new household: what a day usually costs isn't known yet. */
export const NoUsual = story(MATH, {
  hass: withDay({ usual_per_day: null }),
  play: async (ctx) => {
    await shows("Plan €68 a day")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Usual");
  },
});

/** An older bridge doesn't report the next period. */
export const OlderBridge = story(MATH, {
  hass: withDay({ next_period: undefined }),
  play: shows("Fibbers Bridge does not report this yet."),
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
