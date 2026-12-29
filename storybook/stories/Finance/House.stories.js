import { expect } from "storybook/test";

import { states } from "../../src/home/goal.js";
import { householdHass } from "../../src/household.js";
import { deepAll, deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/House Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The window behind the home tile of fibbers-goal: the bar with the percentage and the goal date, what is still to go and what this pay period put in, then what comes next: the next payday, what goes to savings then, and what is left today. `plan_path` adds a button to the Plan page; `amounts: false` leaves only the percentage and the dates. Invented household.",
      },
    },
  },
};

const SAVINGS = "sensor.household_savings";
const BUDGET = "sensor.household_day_budget";
const HOUSE = {
  type: "custom:fibbers-finance-house",
  entity: SAVINGS,
  budget: BUDGET,
  plan_path: "/finance/plan",
};

/** The household of the home pages; `patch` replaces a sensor. */
const homeHass = (patch = {}) =>
  householdHass(
    Object.fromEntries(
      Object.entries({ ...states, ...patch }).map(([id, st]) => [
        id,
        [st.state, st.attributes],
      ]),
    ),
  );

/** The savings sensor with `patch` over its attributes. */
const withSavings = (patch, state = states[SAVINGS].state) =>
  homeHass({
    [SAVINGS]: {
      state,
      attributes: { ...states[SAVINGS].attributes, ...patch },
    },
  });

const body = (config, opts) => story(config, { sheet: true, ...opts });

/** Filled: the bar, the two boxes, what comes next and the button. */
export const Filled = body(HOUSE, {
  hass: homeHass(),
  play: shows(
    "62% €12,000 by 30 Sep",
    "To go €4,550",
    "This period +€1,000",
    "What comes next",
    "Next payday Fri 21 Mar",
    "Then to savings After your bills and daily money €600",
    "Left today 18 days to payday €57",
    "Open the plan",
  ),
});

/** The next payday has an amount of its own; the others share what is left. */
export const OwnAmount = body(HOUSE, {
  hass: withSavings({ next_payday_amount: 900, share_per_payday: 550 }),
  play: async (ctx) => {
    await shows("Then to savings After your bills and daily money €900")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("€600");
  },
});

/** Without `budget` nothing about today, without `plan_path` no button. */
export const OnlySavings = body(
  { type: "custom:fibbers-finance-house" },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await shows("To go €4,550", "Then to savings")(ctx);
      await expect(deepText(ctx.canvasElement)).not.toContain("Left today");
      await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(0);
    },
  },
);

/** `amounts: false`: the percentage and the dates, no amount. */
export const NoAmounts = body(
  { ...HOUSE, amounts: false },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await shows(
        "62% On 30 Sep",
        "Next payday Fri 21 Mar",
        "Open the plan",
      )(ctx);
      const text = deepText(ctx.canvasElement);
      await expect(text).not.toContain("€");
      await expect(text).not.toContain("To go");
      await expect(text).not.toContain("Left today");
    },
  },
);

/** Money was taken out again this period, and no payday is left before the goal date. */
export const TakenOut = body(HOUSE, {
  hass: withSavings({
    paydays_remaining: [],
    plan: [
      {
        date: "2031-02-26",
        amount: 1000,
        taken_out: 1200,
        done: true,
        after: 7450,
      },
    ],
  }),
  play: async (ctx) => {
    await shows("This period −€200", "Left today")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("Next payday");
    await expect(text).not.toContain("Then to savings");
  },
});

/** Large amounts at 320 px, in Dutch. */
export const Narrow = {
  ...body(HOUSE, {
    hass: withSavings(
      { goal: 1234567, next_payday_amount: 123456 },
      "-12345.67",
    ),
    width: 320,
    play: fits(
      "€ 1.234.567 op 30 sep",
      "Nog te gaan € 1.246.913",
      "Daarna naar sparen",
      "€ 123.456",
    ),
  }),
  globals: { language: "nl" },
};

/** Loading: the sensor has no value yet. */
export const Loading = body(HOUSE, {
  hass: homeHass({ [SAVINGS]: { state: "unknown", attributes: {} } }),
  play: shows("Loading…"),
});

/** No data: no goal is set. */
export const Empty = body(HOUSE, {
  hass: withSavings({ goal: null }),
  play: shows("No savings goal is set yet."),
});

/** Couldn't load: the sensor is unavailable. */
export const Error = body(HOUSE, {
  hass: homeHass({ [SAVINGS]: { state: "unavailable", attributes: {} } }),
  play: shows("Not available", "Try again"),
});

/** A sensor that doesn't exist. */
export const WrongId = body(
  { ...HOUSE, entity: "sensor.household_saving" },
  {
    hass: homeHass(),
    play: shows("sensor.household_saving", "Try again"),
  },
);
