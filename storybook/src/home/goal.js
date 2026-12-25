/* The savings goal and the day budget of the home pages: the invented household of the
 * finance stories, with €57 left today. */
import { dayBudget, householdHass } from "../household.js";

const SAVINGS = "sensor.household_savings";
const BUDGET = "sensor.household_day_budget";

const [left, budget] = dayBudget({ budget: 57 });
const { state, attributes } = householdHass().states[SAVINGS];

export const states = {
  [SAVINGS]: { state, attributes },
  [BUDGET]: { state: left, attributes: budget },
};

export const answers = {};
