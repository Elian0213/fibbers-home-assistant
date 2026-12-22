import { dayBudgetAttrs, householdHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Bills",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Which bills are coming? The bills of this pay period still to pay, late ones in red; the button opens every bill of the period. Invented household.",
      },
    },
  },
};

const BILLS = { type: "custom:fibbers-bills" };
const ID = "sensor.household_day_budget";

const allPaid = () => {
  const a = dayBudgetAttrs();
  a.fixed_costs_due = a.fixed_costs_due.map((b) => ({ ...b, status: "paid" }));
  return a;
};

/** Filled: the next bills by date, the late one in red. */
export const Filled = story(BILLS, {
  hass: householdHass(),
  play: shows(
    "Which bills are coming?",
    "€1,092 until 20 Mar",
    "Blinkfone",
    "2 days late",
    "Haven Insurance",
    "All 6 bills",
  ),
});

/** Every bill is paid. */
export const AllPaid = story(BILLS, {
  hass: householdHass({ [ID]: ["26", allPaid()] }),
  play: shows("Every bill of this period is paid.", "All 6 bills"),
});

/** Loading. */
export const Loading = story(BILLS, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no bills in this period. */
export const Empty = story(BILLS, {
  hass: householdHass({
    [ID]: ["26", { ...dayBudgetAttrs(), fixed_costs_due: [] }],
  }),
  play: shows("No bills this period."),
});

/** Error. */
export const Error = story(BILLS, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});

/** fibbers-fixed-costs is an alias of this card. */
export const OldFixedCosts = story(
  { type: "custom:fibbers-fixed-costs" },
  { hass: householdHass(), play: shows("Which bills are coming?") },
);
