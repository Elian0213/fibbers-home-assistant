import { expect, waitFor } from "storybook/test";

import { dayBudget, householdHass } from "../../src/household.js";
import { deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Income",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Every salary and allowance with the day it is expected next; one that is overdue is marked. A row opens what came in this pay period. Invented household.",
      },
    },
  },
};

const INCOME = { type: "custom:fibbers-income" };
const ID = "sensor.household_day_budget";

const [LEFT, ATTRS] = dayBudget();
const withIncomes = (incomes) =>
  householdHass({ [ID]: [LEFT, { ...ATTRS, incomes }] });

/** Filled: the allowances and salaries, by date. */
export const Filled = story(INCOME, {
  hass: householdHass(),
  play: shows(
    "Coming in",
    "7 Mar Care allowance, Robin +€87",
    "21 Mar Sam, salary +€1,710",
    "28 Mar Robin, salary +€1,960",
  ),
});

/** A row opens what came in this pay period. */
export const Opens = story(INCOME, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Sam, salary");
    await waitFor(() =>
      expect(deepText(document.body)).toContain("From 21 Feb"),
    );
  },
});

/** Later than expected, with a long name on the narrowest phone. */
export const Late = story(INCOME, {
  hass: withIncomes([
    {
      ...ATTRS.incomes[0],
      person: "Someone With a Very Long Name Indeed",
      amount: 12345.67,
      late: true,
    },
  ]),
  width: 320,
  play: fits("Late +€12,346"),
});

/** Loading. */
export const Loading = story(INCOME, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no income known yet. */
export const Empty = story(INCOME, {
  hass: withIncomes([]),
  play: shows("No income is known yet."),
});

/** Error. */
export const Error = story(INCOME, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
