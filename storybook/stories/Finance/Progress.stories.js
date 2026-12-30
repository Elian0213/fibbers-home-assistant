import { expect } from "storybook/test";

import { DAYS, dayBudget, householdHass } from "../../src/household.js";
import {
  arrowBack,
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Progress",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The window behind the title of fibbers-insights: the plan for the full days since payday, what was spent, and what the difference does to the budget of a day. The last days open their payments. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const PROGRESS = { type: "custom:fibbers-finance-progress" };
const ID = "sensor.household_day_budget";
const withDay = (state) => householdHass({ [ID]: state });

/** The day budget with `insights` changed. */
const withInsights = (patch) => {
  const [state, attrs] = dayBudget();
  return withDay([
    state,
    { ...attrs, insights: { ...attrs.insights, ...patch } },
  ]);
};

/** Over plan: a day gets less than at the start. The newest day first. */
export const Filled = story(PROGRESS, {
  hass: householdHass(),
  play: shows(
    "€326 more spent than planned in 10 days. That is why €60 a day is now €42.",
    "We planned €601.70 We spent €927.96",
    "Day by day 3 of 7 days over Sun 2 Mar €83.30",
    "Mon 24 Feb €91.45",
    "the plan, €60 a day",
  ),
});

/** Under plan: what is left over goes to the days to come. */
export const UnderPlan = story(PROGRESS, {
  hass: withDay(DAYS.under),
  play: shows(
    "€122 less spent than planned in 10 days. That is why €60 a day is now €67.",
  ),
});

/** The day after payday, which the bank hasn't reported: nothing to open. */
export const UnknownDay = story(PROGRESS, {
  hass: withInsights({
    plan: {
      per_day: 60.17,
      days: 1,
      planned: 60.17,
      spent: 0,
      difference: 60.17,
    },
    days: [{ date: "2031-03-02", spent: 0, known: false, within: false }],
  }),
  play: async (ctx) => {
    await shows(
      "less spent than planned in 1 day.",
      "Day by day Sun 2 Mar Not known yet",
    )(ctx);
    await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(0);
  },
});

/** Large amounts at 320 px, in Dutch. */
export const Narrow = {
  ...story(PROGRESS, {
    hass: withInsights({
      plan: {
        per_day: 12345.67,
        days: 10,
        planned: 123456.7,
        spent: 234567.8,
        difference: -111111.1,
      },
    }),
    width: 320,
    play: fits("€ 111.111 meer uitgegeven", "€ 234.567,80", "Dag voor dag"),
  }),
  globals: { language: "nl" },
};

/** Payday itself: no plan yet. */
export const Empty = story(PROGRESS, {
  hass: withInsights({ plan: undefined }),
  play: shows("Not known yet"),
});

/** Loading. */
export const Loading = story(PROGRESS, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Error: the sensor is unavailable. */
export const Error = story(PROGRESS, {
  hass: withDay(["unavailable", {}]),
  play: shows("Try again"),
});

/** A day opens its payments, and leads back. */
export const OpensDay = story(
  { type: "custom:fibbers-insights" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      const dialog = { canvasElement: document.body };
      await press(ctx.canvasElement, "over plan");
      await press(document.body, "Sun 2 Mar");
      await shows("€83.30 on Sun 2 Mar", "Fresh Corner", "Noodle Bar")(dialog);
      await expect(deepText(document.body)).not.toContain("Daily Basket");
      arrowBack();
      await shows("Are we on plan?", "€326 more spent")(dialog);
    },
  },
);

/** A day that isn't complete is in the list, not in the sum. */
export const DaySoFar = story(PROGRESS, {
  hass: withInsights({
    days: [{ date: "2031-03-02", spent: 37, known: false, within: null }],
  }),
  play: shows("We spent €927.96", "Sun 2 Mar €37.00 So far"),
});
