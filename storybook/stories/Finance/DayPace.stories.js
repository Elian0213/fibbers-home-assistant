import { expect } from "storybook/test";

import { householdHass } from "../../src/household.js";
import { deepAll, deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Day Pace",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What to spend a day, and where the savings end on the goal date with that, as we spend now and as usual. A full circle is the goal. Needs Fibbers Bridge 0.14. Invented household.",
      },
    },
  },
};

const PACE = { type: "custom:fibbers-day-pace" };
const ID = "sensor.household_savings";
const SAVINGS = householdHass().states[ID];
const { outlook: OUTLOOK } = SAVINGS.attributes;
const withOutlook = (patch) =>
  householdHass({
    [ID]: [
      SAVINGS.state,
      { ...SAVINGS.attributes, outlook: { ...OUTLOOK, ...patch } },
    ],
  });
const end = (perDay, projected) => ({
  per_day: perDay,
  projected,
  difference: projected - 12000,
});

/** Filled: the plan reaches the goal, now and as usual don't. */
export const Filled = story(PACE, {
  hass: householdHass(),
  width: 360,
  play: fits(
    "Spend €42 a day",
    "€42 our plan €17,196 reaches the goal",
    "€93 now €5,512 short",
    "€90 as usual €4,921 short",
  ),
});

/** Wide: larger circles. */
export const Wide = story(PACE, { hass: householdHass(), width: 780 });

/** Every amount reaches the goal. */
export const AllReach = story(PACE, {
  hass: withOutlook({ pace: end(40, 15000), usual: end(50, 12000) }),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("€15,000", "€12,000")({ canvasElement });
    expect(deepText(canvasElement)).not.toContain("short");
  },
});

/** None does, the plan neither: amber and without a check. */
export const NoneReach = story(PACE, {
  hass: withOutlook({ keep_to: end(0, 11000) }),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("Spend €0 a day", "€1,000 short")({ canvasElement });
    expect(deepText(canvasElement)).not.toContain("reaches the goal");
  },
});

/** No pace yet: that circle is left out. */
export const NoPace = story(PACE, {
  hass: withOutlook({ pace: null }),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("as usual")({ canvasElement });
    expect(deepAll(canvasElement, "li")).toHaveLength(2);
  },
});

/** Below zero: all of the circle is short. */
export const BelowZero = story(PACE, {
  hass: withOutlook({ pace: end(160, -4000), usual: null }),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("€16,000 short")({ canvasElement });
    const circles = deepAll(canvasElement, "svg circle");
    expect(circles.map((c) => c.style.stroke)).toEqual([
      "var(--color-accent)",
      "var(--color-amber)",
    ]);
  },
});

/** The narrowest phone. */
export const Narrow = story(PACE, {
  hass: householdHass(),
  width: 320,
  play: fits("Spend €42 a day"),
});

/** Dutch, on the narrowest phone. */
export const Dutch = {
  ...story(PACE, {
    hass: householdHass(),
    width: 320,
    play: fits("Geef € 42 per dag uit", "ons plan", "€ 5.512 tekort"),
  }),
  globals: { language: "nl" },
};

/** Light. */
export const Light = {
  ...story(PACE, { hass: householdHass(), width: 360 }),
  globals: { theme: "light" },
};

/** A bridge before 0.14 doesn't say what to keep to. */
export const OlderBridge = story(PACE, {
  hass: withOutlook({ keep_to: undefined }),
  play: shows("Not known yet"),
});

/** Empty: no goal is set. */
export const NoGoal = story(PACE, {
  hass: householdHass({
    [ID]: [SAVINGS.state, { ...SAVINGS.attributes, goal: null }],
  }),
  play: shows("No savings goal is set yet."),
});

/** Loading. */
export const Loading = story(PACE, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Error. */
export const Error = story(PACE, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
