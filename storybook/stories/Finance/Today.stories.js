import { expect } from "storybook/test";
import { dayBudgetAttrs, householdHass } from "../../src/household.js";
import { deepAll, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";


export default {
  title: "Cards/Finance/Today",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'What can we spend today and this week? From fibbers-bridge\'s `sensor.household_day_budget`: what is left today with one sentence on what it means, a "Why this amount?" dialog, and the next seven days. A day opens its own dialog. Invented household, today is Monday 3 March 2031.',
      },
    },
  },
};

const TODAY = { type: "custom:fibbers-today" };
const ID = "sensor.household_day_budget";

/** Filled: €26 left of today's €42, and the week from today. */
export const Filled = story(TODAY, {
  hass: householdHass(),
  play: shows(
    "€26",
    "until Robin's income on 7 Mar",
    "Robin's income",
    "Harbour Day",
  ),
});

/** Over budget: the amount turns red and the sentence says so. */
export const OverBudget = story(TODAY, {
  hass: householdHass({ [ID]: ["-15", dayBudgetAttrs({ over: true })] }),
  play: shows("Today is €15 over budget."),
});

const PACE =
  "You usually spend €90 a day. At that pace the money lasts until 12 Mar.";

/** Far below what a day usually costs: amber, and how long the money lasts. */
export const BelowUsual = story(TODAY, {
  hass: householdHass({ [ID]: ["26", dayBudgetAttrs({ belowUsual: true })] }),
  play: async (ctx) => {
    await shows("€26", PACE)(ctx);
    const amount = deepAll(ctx.canvasElement, "div").find(
      (el) => el.textContent.trim() === "€26",
    );
    await expect(amount).toHaveClass("text-amber");
  },
});

/** Loading: the sensor has no value yet; grey blocks at the final height. */
export const Loading = story(TODAY, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: the sensor is there but has no days yet. */
export const Empty = story(TODAY, {
  hass: householdHass({ [ID]: ["0", { friendly_name: "Day budget" }] }),
  play: shows("The day budget has no days yet."),
});

/** Error: the sensor is unavailable; a retry button. */
export const Error = story(TODAY, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Not available", "Try again"),
});

/** The "Why this amount?" dialog's body. */
export const WhyDialog = story(
  { type: "custom:fibbers-finance-why" },
  {
    hass: householdHass(),
    play: shows("Budget for today", "€42", "Spent today", "Left today", "€26"),
  },
);

/** A day's dialog: Robin's income comes in and the rent is due. */
export const DayDialog = story(
  { type: "custom:fibbers-finance-day", date: "2031-03-07" },
  {
    hass: householdHass(),
    play: shows(
      "To spend",
      "€29",
      "Robin's income expected",
      "+€1,960",
      "Landlord Co",
    ),
  },
);
