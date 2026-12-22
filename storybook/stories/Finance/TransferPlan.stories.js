import { householdHass, savingsAttrs } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Transfer Plan",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "When do we move how much? What this period still has to save, then one transfer to savings per payday until the goal date, the next one marked. Until Fibbers Bridge reports a transfer schedule, each moves what the goal needs per payday. Invented household.",
      },
    },
  },
};

const PLAN = { type: "custom:fibbers-transfer-plan" };
const ID = "sensor.household_savings";

/** Filled: six paydays, the first one next. */
export const Filled = story(PLAN, {
  hass: householdHass(),
  play: shows(
    "When do we move how much?",
    "Now",
    "Move €380",
    "Next",
    "Still to save this period",
    "7 Mar",
    "Move €760",
    "Fri, from Robin's pay",
    "The last one before the goal date",
  ),
});

/** Loading. */
export const Loading = story(PLAN, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no goal set. */
export const Empty = story(PLAN, {
  hass: householdHass({ [ID]: ["7450", savingsAttrs({ goal: false })] }),
  play: shows("No savings goal is set yet."),
});

/** No paydays left before the goal date. */
export const NoPaydays = story(PLAN, {
  hass: householdHass({
    [ID]: [
      "7450",
      { ...savingsAttrs(), needed_this_period: 0, paydays_remaining: [] },
    ],
  }),
  play: shows("No paydays are left before the goal date."),
});

/** The last period before the goal date: only its own share is left. */
export const LastPeriod = story(PLAN, {
  hass: householdHass({
    [ID]: ["7450", { ...savingsAttrs(), paydays_remaining: [] }],
  }),
  play: shows("Now", "Move €380"),
});

/** Error. */
export const Error = story(PLAN, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
