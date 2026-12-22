import { expect } from "storybook/test";
import {
  calculationAttrs,
  dayBudgetAttrs,
  householdHass,
} from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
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

const WHY = { type: "custom:fibbers-finance-why" };
const why = (calculation, budget = {}) =>
  householdHass({
    [ID]: ["26", { ...dayBudgetAttrs(budget), calculation }],
  });

/** "Why this amount?": the sum, in two parts as an income is still to come. */
export const WhyDialog = story(WHY, {
  hass: householdHass(),
  play: shows(
    "What comes in",
    "Robin, salary ○ expected 7 Mar +€1,960",
    "Sam, salary ✓ received 21 Feb +€1,710",
    "✓ €87 received 28 Feb , ○ €87 expected 2 Mar, not in yet +€174",
    "Already on the accounts at the start of 21 Feb +€288",
    "Total in €4,172",
    "What goes out",
    "Rent ○ to pay, next 7 Mar −€845",
    "✓ €31 paid, last 28 Feb , ○ €247 to pay, one is late −€278",
    "Already spent from 21 Feb until yesterday −€1,500",
    "Remaining €862",
    "3 Mar – 6 Mar 4 days €42 a day",
    "7 Mar – 20 Mar 14 days €50 a day",
    "Robin's income of 7 Mar can't be spent before it is in",
    "Budget for today €42",
    "Left today €26",
  ),
});

/** The same amount every day: what remains, divided by the days. */
export const WhyDialogEven = story(WHY, {
  hass: why(calculationAttrs({ even: true })),
  play: shows(
    "Remaining €756",
    "÷ 18 days until Sam's salary on 21 Mar €42 a day",
  ),
});

/** More goes out than comes in. */
export const WhyDialogNothingLeft = story(WHY, {
  hass: why({ ...calculationAttrs(), remaining: -120 }),
  play: shows("Remaining", "nothing free to spend until 21 Mar"),
});

/** On a phone of 390 px, in Dutch: nothing is cut off. */
export const WhyDialogNarrow = {
  ...story(WHY, {
    hass: householdHass(),
    width: 326,
    play: fits(
      "Wat komt er binnen",
      "Vaste lasten",
      "Het inkomen van Robin van 7 mrt",
    ),
  }),
  globals: { language: "nl" },
};

/** A bridge before 0.13.0: today, and the reason in words. */
export const WhyDialogOlderBridge = story(WHY, {
  hass: why(undefined),
  play: async (ctx) => {
    await shows("Budget for today €42", "until Robin's income on 7 Mar")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("What comes in");
  },
});

/** A line opens what is in it, and leads back. */
export const WhyOpensBills = story(TODAY, {
  hass: householdHass(),
  play: async (ctx) => {
    const dialog = { canvasElement: document.body };
    await press(ctx.canvasElement, "Why this amount?");
    await press(document.body, "Fixed expenses");
    await shows(
      "Fixed expenses: €278",
      "Gridline Energy",
      "2 days late",
    )(dialog);
    await expect(deepText(document.body)).not.toContain("Landlord Co");
    await press(document.body, "Back");
    await shows("Why €26 today?", "What goes out")(dialog);
    deepAll(document.body, "[role=dialog] button[aria-label=Close]")[0].click();
  },
});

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
