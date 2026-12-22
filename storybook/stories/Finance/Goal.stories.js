import { householdHass, savingsAttrs } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Goal",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Are we on track for the goal? From fibbers-bridge's `sensor.household_savings`: what is saved, by when, and whether the current pace gets there. `full` (the default) heads the Plan page, `compact` sits on Today. Invented household.",
      },
    },
  },
};

const COMPACT = {
  type: "custom:fibbers-goal",
  variant: "compact",
  tap_action: { action: "navigate", navigation_path: "/finance/plan" },
};
const ID = "sensor.household_savings";

/** Behind: the pace ends €420 short. */
export const Behind = story(COMPACT, {
  hass: householdHass(),
  play: shows(
    "Behind",
    "€7,450",
    "of €12,000 by",
    "€420 short",
    "See the plan",
  ),
});

/** On track: the pace reaches the goal in time. */
export const OnTrack = story(COMPACT, {
  hass: householdHass({ [ID]: ["7450", savingsAttrs({ behind: false })] }),
  play: shows("On track", "we reach it in time"),
});

/** Loading: the sensor has no value yet. */
export const Loading = story(COMPACT, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no goal is set. */
export const Empty = story(COMPACT, {
  hass: householdHass({ [ID]: ["7450", savingsAttrs({ goal: false })] }),
  play: shows("No savings goal is set yet."),
});

/** Error: the sensor is unavailable. */
export const Error = story(COMPACT, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});

const FULL = { type: "custom:fibbers-goal" };

/** Full, for the Plan page: what each payday must add, the pace in words. */
export const Full = story(FULL, {
  hass: householdHass(),
  play: shows(
    "Saved so far",
    "€7,450",
    "Move €380 this period and €760 on each of the 6 paydays until",
    "won't make it in time",
  ),
});

/** Full and on track. */
export const FullOnTrack = story(FULL, {
  hass: householdHass({ [ID]: ["7450", savingsAttrs({ behind: false })] }),
  play: shows("On track", "we get there in time"),
});

/** fibbers-savings-target is an alias: an old config shows the full card. */
export const OldSavingsTarget = story(
  { type: "custom:fibbers-savings-target", variant: "full" },
  { hass: householdHass(), play: shows("Saved so far", "€7,450") },
);
