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
  title: "Cards/Finance/Insights",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "How is it going? The last seven full days against a usual day, what goes well and what to watch: the `insights` of fibbers-bridge's `sensor.household_day_budget`, which picks the lines and their order. A line opens the window behind it; `tap_action` says where the open questions lead. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const INSIGHTS = {
  type: "custom:fibbers-insights",
  tap_action: { action: "navigate", navigation_path: "/finance/accounts" },
};
const ID = "sensor.household_day_budget";
const withDay = (state) => householdHass({ [ID]: state });

/** The day budget with `insights` changed. */
const withInsights = (patch) => {
  const [state, attrs] = dayBudget();
  return withDay([
    state,
    { ...attrs, insights: attrs.insights && { ...attrs.insights, ...patch } },
  ]);
};

const line = (kind, params, opens) => ({ kind, params, opens });
const FEBRUARY = {
  month: "2031-02",
  start: "2031-02-01",
  end: "2031-02-28",
  category: "eating_out",
  label: "Eating out",
};

/** Days in a row at or under a usual day. */
export const Filled = story(INSIGHTS, {
  hass: householdHass(),
  play: shows(
    "5 days in a row under €90",
    "Going well",
    "Saved this period +€1,000",
    "Less on hobbies in February −€26",
    "Watch out",
    "Blinkfone, 2 days late €24",
    "Questions to answer 3",
  ),
});

/** No streak: how many of the seven days. */
export const Week = story(INSIGHTS, {
  hass: withDay(DAYS.mixed),
  play: shows("5 of 7 days under €90"),
});

/** A day the bank hasn't reported is empty and doesn't count. */
export const UnknownDay = story(INSIGHTS, {
  hass: withInsights({
    streak: 0,
    days: dayBudget()[1].insights.days.map((d, i) => ({
      ...d,
      known: i !== 6,
    })),
  }),
  play: shows("4 of 7 days under €90", "Not known yet"),
});

/** The other two things to watch. */
export const ShortAndMore = story(INSIGHTS, {
  hass: withInsights({
    watch: [
      line("bills_short", { amount: 93.1, date: "2031-03-20" }, "bills"),
      line("month_more", { ...FEBRUARY, amount: 43 }, "category"),
    ],
  }),
  play: shows(
    "Short for the bills until 20 Mar €93",
    "More than usual on eating out +€43",
  ),
});

/** A new household: only the days, no empty headings. */
export const NoLines = story(INSIGHTS, {
  hass: withInsights({ good: [], watch: [] }),
  play: async (ctx) => {
    await shows("5 days in a row")(ctx);
    await expect(deepAll(ctx.canvasElement, "h3")).toHaveLength(0);
  },
});

/** A kind this version doesn't know is left out. */
export const NewerBridge = story(INSIGHTS, {
  hass: withInsights({ good: [line("something_new", {}, "savings")] }),
  play: async (ctx) => {
    await shows("Watch out")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Going well");
  },
});

/** A bridge without insights. */
export const OlderBridge = story(INSIGHTS, {
  hass: withDay([dayBudget()[0], { ...dayBudget()[1], insights: undefined }]),
  play: shows("Not known yet"),
});

/** Long names and large amounts at 320 px. */
export const Narrow = story(INSIGHTS, {
  hass: withInsights({
    good: [line("month_less", { ...FEBRUARY, amount: -12345.67 }, "category")],
    watch: [
      line(
        "late",
        {
          name: "Alexandrina-Wilhelminaverzekeringsmaatschappijen",
          days: 12,
          amount: 12345.67,
        },
        "bills",
      ),
    ],
  }),
  width: 320,
  play: fits("−€12,346", "12 days late"),
});

/** Loading. */
export const Loading = story(INSIGHTS, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Error: the sensor is unavailable. */
export const Error = story(INSIGHTS, {
  hass: withDay(["unavailable", {}]),
  play: shows("Try again"),
});

/** A line opens the window behind it. */
export const OpensBills = story(INSIGHTS, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Blinkfone");
    await shows("€1,098.99 in bills")({ canvasElement: document.body });
  },
});

/** Without `tap_action` the questions are a line, not a button. */
export const NoAction = story(
  { type: "custom:fibbers-insights" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Questions to answer")(ctx);
      const buttons = deepAll(ctx.canvasElement, "button").map(deepText);
      await expect(buttons.join()).not.toContain("Questions");
    },
  },
);
