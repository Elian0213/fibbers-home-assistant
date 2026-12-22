import { expect } from "storybook/test";

import { householdHass } from "../../src/household.js";
import { closeDialog, deepAll, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Goal",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Are we on track for the goal? From fibbers-bridge's `sensor.household_savings`: what is saved, of how much, and whether the current pace gets there. `full` (the default) heads the Plan page and opens what went in and out; `compact` is one row on Today that leads to the Plan page. Invented household.",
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

const ON_TRACK = { shortfall: 0, projected_at_goal_date: 12000 };

/** One row on the Today page, which opens the Plan page. */
export const Behind = story(COMPACT, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows("Savings goal €7,450 of €12,000 Behind")(ctx);
    await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(1);
  },
});

/** On track. */
export const OnTrack = story(COMPACT, {
  hass: withSavings(ON_TRACK),
  play: shows("On track"),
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

/** The Plan page's own: the amount large, and how the pace ends. */
export const Full = story(FULL, {
  hass: householdHass(),
  play: shows(
    "€7,450 of €12,000",
    "€1,167 short at this pace",
    "30 September 2031",
  ),
});

/** The pace ends exactly on the goal. */
export const FullOnTrack = story(FULL, {
  hass: withSavings(ON_TRACK),
  play: shows("On track", "At this pace we reach it in time."),
});

/** The pace ends above the goal. */
export const FullOver = story(FULL, {
  hass: withSavings({ ...ON_TRACK, projected_at_goal_date: 12500 }),
  play: shows("€500 over at this pace"),
});

/** Large amounts at 320 px, in Dutch. */
export const FullNarrow = {
  ...story(FULL, {
    hass: withSavings({ goal: 1234567, shortfall: 1246913 }, "-12345.67"),
    width: 320,
    play: fits("−€ 12.346", "€ 1.246.913 tekort in dit tempo"),
  }),
  globals: { language: "nl" },
};

/** The amount opens what went in and out. */
export const OpensSavings = story(FULL, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "In and out, month by month");
    await shows("€7,450.00 saved")({ canvasElement: document.body });
  },
});
