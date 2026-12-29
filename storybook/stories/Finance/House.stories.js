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
          "The window behind the home tile of fibbers-goal: what is saved, whether we make it on the plan, on a usual day and at the pace so far, and the next two transfers. `plan_path` leads to the plan; `amounts: false` leaves only the percentage and the dates. Invented household.",
      },
    },
  },
};

const SAVINGS = "sensor.household_savings";
const HOUSE = {
  type: "custom:fibbers-finance-house",
  entity: SAVINGS,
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

/** Filled: what is saved, whether we make it, what to move next and the button. */
export const Filled = body(HOUSE, {
  hass: homeHass(),
  play: async (ctx) => {
    await shows(
      "€7,450 saved. €4,550 to go, that is 62% done.",
      "One block is €300",
      "Keeping to the plan €12,000 €67 a day",
      "With your usual day €7,079 €90 a day",
      "At your pace since payday €6,488 €93 a day",
      "What comes next 7 Mar To savings Friday €350 21 Mar To savings Friday €600",
      "Open the plan",
    )(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Left today");
  },
});

/** Without `plan_path` no button. */
export const NoPlanPath = body(
  { type: "custom:fibbers-finance-house" },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await shows("€7,450 saved.")(ctx);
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
        "62% of the goal is saved.",
        "7 Mar To savings Friday",
        "Open the plan",
      )(ctx);
      await expect(deepText(ctx.canvasElement)).not.toContain("€");
    },
  },
);

/** The goal is reached: nothing to move. */
export const Reached = body(HOUSE, {
  hass: withSavings({ plan: [], progress_pct: 100, outlook: null }, "12000"),
  play: async (ctx) => {
    await shows("€12,000 saved. The goal is reached.")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("Do we make it?");
    await expect(text).not.toContain("What comes next");
  },
});

/** Large amounts at 320 px, in Dutch. */
export const Narrow = {
  ...body(HOUSE, {
    hass: withSavings({ goal: 1234567, progress_pct: 0 }, "-12345.67"),
    width: 320,
    play: fits(
      "−€ 12.346 gespaard. Nog € 1.246.913 te gaan, dat is 0% van het doel.",
      "Halen we het?",
      "Naar sparen",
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
