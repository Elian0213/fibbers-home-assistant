import { expect } from "storybook/test";

import { dayBudget, householdHass } from "../../src/household.js";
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
  title: "Cards/Finance/Money Flow",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Where does the money go until payday? What the fixed costs still need, what is still to save and what is free to spend, from the day budget sensor's `period_flow`. Each part opens what is behind it. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const FLOW = { type: "custom:fibbers-money-flow" };
const ID = "sensor.household_day_budget";
const withDay = (state, patch = {}) => householdHass({ [ID]: state, ...patch });

const patched = (patch) => {
  const [state, attrs] = dayBudget();
  return [state, { ...attrs, ...patch }];
};

const withFlow = (patch) =>
  withDay(
    patched({ period_flow: { ...dayBudget()[1].period_flow, ...patch } }),
  );

const buttons = (canvas) =>
  deepAll(canvas, "button").map((b) => deepText(b).replace(/\s+/g, " ").trim());

/** The fixed costs, savings and free money until the period ends. */
export const Filled = story(FLOW, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "Until 20 Mar €2,206 available",
      "Fixed costs Still to pay this period €1,099",
      "To savings Still to save this period €350",
      "Free to spend Budget for the next 18 days €757",
    )(ctx);
    await expect(
      deepAll(ctx.canvasElement, "[role=img]")[0],
    ).toHaveAccessibleName(
      "Fixed costs €1,099, To savings €350, Free to spend €757",
    );
  },
});

/** Less than nothing to spend: orange, and only the others in the bar. */
export const NothingFree = story(FLOW, {
  hass: withFlow({ free: -93.1, days: 1 }),
  play: async (ctx) => {
    await shows("Budget for today −€93")(ctx);
    const [bar] = deepAll(ctx.canvasElement, "[role=img]");
    await expect(deepAll(bar, ".fib-dots")).toHaveLength(2);
  },
});

/** Nothing left to save: no part of the bar, but its row stays. */
export const NothingToSave = story(FLOW, {
  hass: withFlow({ to_savings: 0 }),
  play: async (ctx) => {
    await shows("To savings Still to save this period €0")(ctx);
    const [bar] = deepAll(ctx.canvasElement, "[role=img]");
    await expect(deepAll(bar, ".fib-dots")).toHaveLength(2);
  },
});

/** A bridge where the amount to save can't be chosen: a row, no button. */
export const NoSaveAmount = story(FLOW, {
  hass: withDay(patched({ saving: undefined })),
  play: async (ctx) => {
    await shows("To savings")(ctx);
    await expect(buttons(ctx.canvasElement)).toHaveLength(2);
  },
});

const NO_INCOME = patched({ period_flow: null, saving: null });

/** No income is known yet: the fixed costs, and what the goal asks per payday. */
export const NoIncomeKnown = story(FLOW, {
  hass: withDay(NO_INCOME),
  play: async (ctx) => {
    await shows(
      "Until 7 Mar",
      "€1,099",
      "What the goal asks per payday €600",
    )(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Free to spend");
  },
});

/** And without a savings goal: only the fixed costs. */
export const NoSavings = story(FLOW, {
  hass: withDay(NO_INCOME, { "sensor.household_savings": ["0", {}] }),
  play: async (ctx) => {
    await shows("€1,099")(ctx);
    await expect(deepAll(ctx.canvasElement, "li")).toHaveLength(1);
  },
});

/** Large amounts at 320 px, in Dutch. */
export const Narrow = {
  ...story(FLOW, {
    hass: withFlow({ bills: 12345.67, to_savings: 12345.67, free: -12345.67 }),
    width: 320,
    play: fits("€ 12.346 beschikbaar", "−€ 12.346"),
  }),
  globals: { language: "nl" },
};

/** Loading. */
export const Loading = story(FLOW, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Empty: the bridge sent no bill totals. */
export const Empty = story(FLOW, {
  hass: withDay(["10", {}]),
  play: shows("No fixed costs are known for this period."),
});

/** Error: the sensor is unavailable. */
export const Error = story(FLOW, {
  hass: withDay(["unavailable", {}]),
  play: shows("Try again"),
});

/** Each part opens its window. */
export const OpensWindows = story(FLOW, {
  hass: householdHass(),
  play: async (ctx) => {
    const dialog = { canvasElement: document.body };
    await press(ctx.canvasElement, "Fixed costs");
    await shows("Rent and fixed costs", "€1,099 still to pay.")(dialog);
    closeDialog();
    await press(ctx.canvasElement, "To savings");
    await shows("Move to savings", "Until payday on 21 Mar")(dialog);
    closeDialog();
    await press(ctx.canvasElement, "Free to spend");
    await shows("Why €42 a day?")(dialog);
  },
});
