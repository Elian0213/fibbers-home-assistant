import { expect } from "storybook/test";

import { states } from "../../src/home/goal.js";
import { householdHass } from "../../src/household.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Goal",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Are we on track for the goal? From fibbers-bridge's `sensor.household_savings`: what is saved, of how much, and whether the pace since payday gets there. `tap_action` says where it leads, usually the Plan page. `variant: home` is the tile of the home page, under its own `name`, which opens the goal's window and has what is left of today's budget (`budget`) under it. `amounts: false` leaves only the percentage. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const GOAL = {
  type: "custom:fibbers-goal",
  tap_action: { action: "navigate", navigation_path: "/finance/plan" },
};
const ID = "sensor.household_savings";

/** The savings sensor with `patch` over its attributes. */
const withSavings = (patch, state) => {
  const { [ID]: st } = householdHass().states;
  return householdHass({
    [ID]: [state ?? st.state, { ...st.attributes, ...patch }],
  });
};

/** The savings sensor with `patch` over its outlook. */
const withOutlook = (patch) => {
  const { outlook } = householdHass().states[ID].attributes;
  return withSavings({ outlook: { ...outlook, ...patch } });
};

const pace = (perDay, projected, since = "payday") => ({
  per_day: perDay,
  since,
  projected,
  difference: projected - 12000,
});

/** One row on the Today page, which opens the Plan page. */
export const Almost = story(GOAL, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows("Savings goal €7,450 of €12,000 Almost")(ctx);
    await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(1);
  },
});

/** On track. */
export const OnTrack = story(GOAL, {
  hass: withOutlook({ status: "on_track", pace: pace(60, 13409) }),
  play: shows("On track"),
});

/** Behind: far more a day than the goal allows. */
export const Behind = story(GOAL, {
  hass: withOutlook({ status: "behind", pace: pace(110, 2859) }),
  play: shows("Behind"),
});

/** Without `tap_action` it opens what went in and out. */
export const OpensSavings = story(
  { type: "custom:fibbers-goal" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await press(ctx.canvasElement, "Savings goal");
      await shows(
        "€7,450.00 saved",
        "To end exactly on the goal",
      )({ canvasElement: document.body });
    },
  },
);

/** Large amounts at 320 px, in Dutch. */
export const Narrow = {
  ...story(GOAL, {
    hass: withSavings({ goal: 1234567 }, "-12345.67"),
    width: 320,
    play: fits("−€ 12.346", "van € 1.234.567"),
  }),
  globals: { language: "nl" },
};

/** Loading: the sensor has no value yet. */
export const Loading = story(GOAL, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no goal is set. */
export const Empty = story(GOAL, {
  hass: withSavings({ goal: null }),
  play: shows("No savings goal is set yet."),
});

/** Error: the sensor is unavailable. */
export const Error = story(GOAL, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});

const BUDGET = "sensor.household_day_budget";
const HOME = {
  type: "custom:fibbers-goal",
  variant: "home",
  name: "Our house",
  entity: ID,
  budget: BUDGET,
  today_path: "/finance/today",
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

/** Without the bridge's day budget. */
const noBudget = () => {
  const hass = homeHass();
  delete hass.states[BUDGET];
  return hass;
};

/** The tile of the home page: the goal, and what is left today. */
export const Home = story(HOME, {
  hass: homeHass(),
  play: async (ctx) => {
    await shows("Our house €7,450 of €12,000", "Left today €57")(ctx);
    await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(2);
  },
});

/** Without `name` it is the savings goal; without `today_path` the second row is no link. */
export const HomeNoLink = story(
  { type: "custom:fibbers-goal", variant: "home", budget: BUDGET },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await shows("Savings goal €7,450 of €12,000", "Left today €57")(ctx);
      await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(1);
    },
  },
);

/** The day budget isn't there: only the goal. */
export const HomeNoBudget = story(HOME, {
  hass: noBudget(),
  play: async (ctx) => {
    await shows("Our house €7,450 of €12,000")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Left today");
  },
});

/** `amounts: false`: only the percentage, for a screen that visitors see. */
export const HomeNoAmounts = story(
  { ...HOME, amounts: false },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await shows("Our house 62%")(ctx);
      const text = deepText(ctx.canvasElement);
      await expect(text).not.toContain("€");
      await expect(text).not.toContain("Left today");
    },
  },
);

/** Large amounts at 320 px, in Dutch. */
export const HomeNarrow = {
  ...story(HOME, {
    hass: homeHass({
      [ID]: {
        state: "-12345.67",
        attributes: { ...states[ID].attributes, goal: 1234567 },
      },
    }),
    width: 320,
    play: fits("−€ 12.346", "van € 1.234.567", "Vandaag over"),
  }),
  globals: { language: "nl" },
};

/** Loading: the sensor has no value yet. */
export const HomeLoading = story(HOME, {
  hass: homeHass({ [ID]: { state: "unknown", attributes: {} } }),
  play: shows("Loading…"),
});

/** Empty: no goal is set. */
export const HomeEmpty = story(HOME, {
  hass: homeHass({
    [ID]: {
      state: states[ID].state,
      attributes: { ...states[ID].attributes, goal: null },
    },
  }),
  play: shows("No savings goal is set yet."),
});

/** Error: the sensor is unavailable. */
export const HomeError = story(HOME, {
  hass: homeHass({ [ID]: { state: "unavailable", attributes: {} } }),
  play: shows("Try again"),
});

/** A sensor that doesn't exist: its id and the option it came from. */
export const HomeWrongId = story(
  { ...HOME, entity: "sensor.household_saving" },
  {
    hass: homeHass(),
    play: shows("sensor.household_saving doesn't exist (option entity)"),
  },
);

/** The first row opens the window of the goal. */
export const OpensHouse = story(HOME, {
  hass: homeHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Our house");
    await shows(
      "Our house €12,000 by 30 September 2031",
      "€7,450 saved. €4,550 to go",
      "Open the plan",
    )({ canvasElement: document.body });
  },
});
