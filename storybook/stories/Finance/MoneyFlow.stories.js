import { expect } from "storybook/test";
import { dayBudgetAttrs, householdHass } from "../../src/household.js";

import { deepAll, deepText, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Money Flow",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Where does the money go until payday? What the bills still need, what is still to save and what is free to spend, from the day budget sensor's `period_flow`. Tap the bills for the list. Invented household.",
      },
    },
  },
};

const FLOW = { type: "custom:fibbers-money-flow" };
const ID = "sensor.household_day_budget";

/** Filled: the bills, savings and free money until the period ends. */
export const Filled = story(FLOW, {
  hass: householdHass(),
  play: shows(
    "until Thu 20 Mar",
    "Bills €1,092",
    "To savings €380 Still to save this period",
    "Free to spend €846",
  ),
});

const OLD_BRIDGE = ["26", dayBudgetAttrs({ flow: false })];

/** Fibbers Bridge 0.10.0: savings per payday, free money not known. */
export const OlderBridge = story(FLOW, {
  hass: householdHass({ [ID]: OLD_BRIDGE }),
  play: shows(
    "until Fri 7 Mar",
    "€1,092",
    "€760",
    "Free to spend Not known yet",
  ),
});

/** 0.10.0 without a savings sensor: the savings part is not known either. */
export const NoSavings = story(FLOW, {
  hass: householdHass({ [ID]: OLD_BRIDGE, "sensor.household_savings": null }),
  play: shows("€1,092", "To savings Not known yet"),
});

/** Loading. */
export const Loading = story(FLOW, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: the bridge sent no bill totals. */
export const Empty = story(FLOW, {
  hass: householdHass({ [ID]: ["10", { today: {} }] }),
  play: shows("No bills are known for this period."),
});

/** Error: the sensor is missing. */
export const Error = story(FLOW, {
  hass: householdHass({ [ID]: null }),
  play: shows("Try again"),
});

/** The bills dialog opens on what is still to pay: late first, then by date. */
export const BillsDialog = story(
  { type: "custom:fibbers-finance-bills" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows(
        "To pay",
        "Blinkfone",
        "2 days late",
        "Haven Insurance",
        "due 2 Mar, no payment seen yet",
        "due 7 Mar",
      )(ctx);
      // The status asks attention in amber, not only the amount.
      const unseen = deepAll(ctx.canvasElement, "span").find(
        (el) => deepText(el).trim() === "due 2 Mar, no payment seen yet",
      );
      expect(unseen.className).toContain("text-amber");
    },
  },
);

/** The bills dialog's Paid tab. */
export const BillsDialogPaid = story(
  { type: "custom:fibbers-finance-bills" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await press(ctx.canvasElement, "Paid");
      await shows("Polder Water", "paid 28 Feb")(ctx);
    },
  },
);
