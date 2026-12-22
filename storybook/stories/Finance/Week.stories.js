import { expect } from "storybook/test";

import { DAYS, dayBudget, householdHass } from "../../src/household.js";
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
  title: "Cards/Finance/Week",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What do the next days look like? The budget of the next seven days from fibbers-bridge's `sensor.household_day_budget`, against a usual day (the dashed line), with the income, bills, savings and holidays on each. Columns on a phone, a list from 800 px. A day opens its window. Invented household, today is Monday 3 March 2031.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const WEEK = { type: "custom:fibbers-week" };
const DAY = { type: "custom:fibbers-finance-day" };
const ID = "sensor.household_day_budget";
const withDay = (state) => householdHass({ [ID]: state });

const patched = (patch, options) => {
  const [state, attrs] = dayBudget(options);
  return withDay([state, { ...attrs, ...patch }]);
};

const LONG = "Alexandrina-Wilhelmina van Oranje-Nassau Verzekeringen";
const manyBills = {
  fixed_costs_due: Array.from({ length: 100 }, (_, i) => ({
    name: `${LONG} ${i + 1}`,
    owner: LONG,
    due_date: "2031-03-04",
    amount: 12345.67,
    status: "open",
  })),
};

/** Columns: a dot per event, with its name for screen readers. */
export const Filled = story(WEEK, {
  hass: householdHass(),
  play: shows(
    "Next 7 days usual €90",
    "Mon 3",
    "Haven Insurance −€118",
    "Robin's income +€87, Rent −€845, To savings −€350",
    "Harbour Day",
  ),
});

/** From 800 px a list, with the events in words. */
export const Wide = {
  ...story(WEEK, {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Today", "Fri 7")(ctx);
      const [columns, list] = deepAll(ctx.canvasElement, "ol");
      await expect(columns).not.toBeVisible();
      await expect(list).toBeVisible();
    },
  }),
  globals: { frame: "desktop" },
};

/** Today is over budget; an income raises the days after it. */
export const Mixed = story(WEEK, {
  hass: patched(
    { today: { date: "2031-03-03", budget: 30, spent: 45, left: -15 } },
    { week: [0, 32, 32, 96, 96, 96, 96] },
  ),
  play: shows("−€15", "€0", "€32", "€96"),
});

/** Without a usual day: no dashed line and no legend, green or red. */
export const NoUsualDay = story(WEEK, {
  hass: patched({ usual_per_day: null }),
  play: async (ctx) => {
    await shows("Next 7 days")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("usual");
    await expect(
      deepAll(ctx.canvasElement, ".bg-card2 .bg-amberbg"),
    ).toHaveLength(0);
  },
});

/** A bridge without groups, savings and holidays: only what it says. */
export const OlderBridge = story(WEEK, {
  hass: patched({
    saving: undefined,
    fixed_costs_due: dayBudget()[1].fixed_costs_due.map((b) => ({
      ...b,
      group: undefined,
    })),
  }),
  play: async (ctx) => {
    await shows("Landlord Co −€423, Landlord Co −€423")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("To savings");
  },
});

/** Large amounts and a hundred bills on one day, at 320 px. */
export const Narrow = story(WEEK, {
  hass: patched(manyBills, { spent: 12387.72, week: Array(7).fill(12345.67) }),
  width: 320,
  play: fits("Next 7 days", "−12k", "12k"),
});

/** Loading. */
export const Loading = story(WEEK, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Empty: the sensor has no days yet. */
export const Empty = story(WEEK, {
  hass: withDay(["0", {}]),
  play: shows("The day budget has no days yet."),
});

/** Error: the sensor is unavailable. */
export const Error = story(WEEK, {
  hass: withDay(["unavailable", {}]),
  play: shows("Try again"),
});

/** A day opens its window. */
export const OpensDay = story(WEEK, {
  hass: withDay(DAYS.spent),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Rent");
    await shows(
      "€42 on Fri 7 Mar",
      "Move to savings −€350.00",
    )({
      canvasElement: document.body,
    });
  },
});

/** A day's window: what comes in and what goes out. */
export const DayWindow = story(
  { ...DAY, date: "2031-03-07" },
  {
    hass: householdHass(),
    play: shows(
      "Comes in Care allowance, Robin €87.00",
      "Goes out Rent Joint −€845.00",
      "Move to savings −€350.00",
      "Already taken off your €42.",
    ),
  },
);

/** A day without income or bills. */
export const DayWindowQuiet = story(
  { ...DAY, date: "2031-03-04" },
  {
    hass: householdHass(),
    play: shows("No income or fixed costs expected on this day."),
  },
);

/** A hundred bills with long names, at 320 px. */
export const DayWindowNarrow = story(
  { ...DAY, date: "2031-03-04" },
  {
    hass: patched(manyBills),
    width: 320,
    play: fits(`${LONG} 100`, "−€12,345.67"),
  },
);

/** The window stayed open past midnight. */
export const DayWindowPast = story(
  { ...DAY, date: "2031-03-02" },
  {
    hass: householdHass(),
    play: shows("This day is no longer in the day budget."),
  },
);
