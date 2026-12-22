import { expect } from "storybook/test";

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
          "Are we on track for the goal? From fibbers-bridge's `sensor.household_savings`: what is saved, of how much, and whether the pace since payday gets there. `full` (the default) heads the Plan page with that pace and the most a day that still reaches the goal, and opens the longer view; `compact` is one row on Today that leads to the Plan page. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const COMPACT = {
  type: "custom:fibbers-goal",
  variant: "compact",
  tap_action: { action: "navigate", navigation_path: "/finance/plan" },
};
const FULL = { type: "custom:fibbers-goal" };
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
export const Almost = story(COMPACT, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows("Savings goal €7,450 of €12,000 Almost")(ctx);
    await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(1);
  },
});

/** On track. */
export const OnTrack = story(COMPACT, {
  hass: withOutlook({ status: "on_track", pace: pace(60, 13409) }),
  play: shows("On track"),
});

/** Behind: far more a day than the goal allows. */
export const Behind = story(COMPACT, {
  hass: withOutlook({ status: "behind", pace: pace(110, 2859) }),
  play: shows("Behind"),
});

/** A bridge without an outlook says nothing about how it goes. */
export const OlderBridge = story(COMPACT, {
  hass: withSavings({ outlook: undefined }),
  play: async (ctx) => {
    await shows("€7,450 of €12,000")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toMatch(/Behind|Almost|On track/);
  },
});

/** Without `tap_action` it is no button. */
export const NoAction = story(
  { type: "custom:fibbers-goal", variant: "compact" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("€7,450")(ctx);
      await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(0);
    },
  },
);

/** Large amounts at 320 px, in Dutch. */
export const Narrow = {
  ...story(COMPACT, {
    hass: withSavings({ goal: 1234567 }, "-12345.67"),
    width: 320,
    play: fits("−€ 12.346", "van € 1.234.567"),
  }),
  globals: { language: "nl" },
};

/** Loading: the sensor has no value yet. */
export const Loading = story(COMPACT, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no goal is set. */
export const Empty = story(COMPACT, {
  hass: withSavings({ goal: null }),
  play: shows("No savings goal is set yet."),
});

/** Error: the sensor is unavailable. */
export const Error = story(COMPACT, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});

/** The Plan page's own: the amount large, where the pace ends and the most a day. */
export const Full = story(FULL, {
  hass: householdHass(),
  play: shows(
    "€7,450 of €12,000",
    "At your pace since payday: €6,488 −€5,512",
    "Goal: at most €66 a day",
    "30 September 2031",
  ),
});

/** The first days after payday: the pace of the period before. */
export const FullLastPeriod = story(FULL, {
  hass: withOutlook({
    status: "on_track",
    pace: pace(60, 13409, "last_period"),
  }),
  play: shows("On track", "At your pace last period: €13,409 +€1,409"),
});

/** No pace yet: only the most a day. */
export const FullNoPace = story(FULL, {
  hass: withOutlook({ pace: null }),
  play: async (ctx) => {
    await shows("Goal: at most €66 a day")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("At your pace");
  },
});

/** A bridge without an outlook: no pace, and nothing in its place. */
export const FullOlderBridge = story(FULL, {
  hass: withSavings({ outlook: undefined }),
  play: async (ctx) => {
    await shows("€7,450 of €12,000", "30 September 2031")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toMatch(/pace|at most|Behind/);
  },
});

/** Large amounts at 320 px, in Dutch. */
export const FullNarrow = {
  ...story(FULL, {
    hass: withSavings(
      {
        goal: 1234567,
        outlook: {
          status: "behind",
          max_per_day: 0,
          pace: {
            per_day: 1234.5,
            since: "last_period",
            projected: -1246913,
            difference: -2481480,
          },
        },
      },
      "-12345.67",
    ),
    width: 320,
    play: fits(
      "−€ 12.346",
      "In jullie tempo van de vorige periode: −€ 1.246.913 −€ 2.481.480",
      "Doel: hoogstens € 0 per dag",
    ),
  }),
  globals: { language: "nl" },
};

/** The amount opens the longer view. */
export const OpensSavings = story(FULL, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "In and out, month by month");
    await shows(
      "€7,450.00 saved",
      "Keeping to the plan",
    )({ canvasElement: document.body });
  },
});
