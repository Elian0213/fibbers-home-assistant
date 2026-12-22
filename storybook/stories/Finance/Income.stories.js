import { dayBudgetAttrs, householdHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Income",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What still comes in? Every salary and allowance with the date it is expected next; one that is overdue is marked. Invented household.",
      },
    },
  },
};

const INCOME = { type: "custom:fibbers-income" };
const ID = "sensor.household_day_budget";

/** Filled: a late allowance and two salaries, by date. */
export const Filled = story(INCOME, {
  hass: householdHass(),
  play: shows(
    "What still comes in?",
    "Care allowance, Joint",
    "Later than expected",
    "Robin, salary",
    "+€1,960",
    "Sam, salary",
  ),
});

/** Loading. */
export const Loading = story(INCOME, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no income known yet. */
export const Empty = story(INCOME, {
  hass: householdHass({ [ID]: ["26", { ...dayBudgetAttrs(), incomes: [] }] }),
  play: shows("No income is known yet."),
});

/** Error. */
export const Error = story(INCOME, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
