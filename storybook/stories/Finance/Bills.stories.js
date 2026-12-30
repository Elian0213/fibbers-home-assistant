import { expect } from "storybook/test";

import { dayBudget, householdHass, setAside } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Bills Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Every bill of the pay period: to pay per week, paid, or all, with bills that belong together in a row that unfolds. Invented household.",
      },
    },
  },
};

const WINDOW = { type: "custom:fibbers-finance-bills" };
const ID = "sensor.household_day_budget";

const [LEFT, ATTRS] = dayBudget();
const withBills = (bills) =>
  householdHass({ [ID]: [LEFT, { ...ATTRS, fixed_costs_due: bills }] });

const paid = ATTRS.fixed_costs_due.map((b) => ({
  ...b,
  status: "paid",
  paid_on: b.due_date,
}));

const LONG = "The Very Long Named Insurance Company of the Northern Harbour";
const long = [
  {
    ...ATTRS.fixed_costs_due[1],
    name: LONG,
    owner: LONG,
    amount: 12345.67,
  },
];

const hundred = Array.from({ length: 100 }, (_, i) => ({
  ...ATTRS.fixed_costs_due[2],
  name: `Bill ${i + 1}`,
}));

/** What is to pay, the late one first; the bank fees unfold in place. */
export const Window = story(WINDOW, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "€1,099 still to pay. It is already taken off your €42 a day.",
      "To pay, 8 −€1,098.99 Paid, 1 −€31.00",
      "1 Mar Blinkfone 2 days late , Robin −€24.00",
      "Still to come −€1,074.99 5 Mar",
      "7 Mar Rent Joint, in 2 parts −€845.00",
      "17 Mar Bank fees 2 payments, until 18 Mar −€6.40",
    )(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Example Bank");
    await press(ctx.canvasElement, "Bank fees");
    await shows("Example Bank")(ctx);
    const open = deepAll(ctx.canvasElement, "[aria-expanded=true]");
    expect(open.map((b) => deepText(b)).join()).toContain("Bank fees");
  },
});

/** What is paid, by the day it was paid. */
export const Paid = story(WINDOW, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Paid, 1");
    await shows("Polder Water")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Blinkfone");
  },
});

/** Its day has passed and the bank shows no payment. */
export const WindowNotSeen = story(WINDOW, {
  hass: withBills([
    { ...ATTRS.fixed_costs_due[1], status: "open", days_late: 0 },
  ]),
  play: shows("Still to come", "due Sat 1 Mar, no payment seen yet"),
});

/** The window when nothing is left to pay. */
export const WindowNothingLeft = story(WINDOW, {
  hass: withBills(paid),
  play: shows("Nothing is left to pay this period."),
});

/** The window with a long name and a large amount, on the narrowest phone. */
export const WindowNarrow = story(WINDOW, {
  hass: withBills(long),
  width: 320,
  play: fits("€12,345.67", "2 days late"),
});

/** The window with a hundred bills. */
export const WindowHundred = story(WINDOW, {
  hass: withBills(hundred),
  play: shows("Bill 1 ", "Bill 100"),
});

// ---- ready in the account set aside for the rent -----------------------------

// The text is read with a space before what has its own colour.

const ready = (name, group, text, width = 360) =>
  story(WINDOW, {
    hass: householdHass(setAside(name)),
    width,
    sheet: true,
    play: async (ctx) => {
      await press(ctx.canvasElement, group);
      await fits(...text)(ctx);
    },
  });

/** The rent is ready, together and per part. */
export const Ready = ready("all", "Rent", [
  "Rent Joint, in 2 parts , ready in Buffer −€845.00",
  "Landlord Co Joint, Fri 7 Mar , ready in Buffer −€422.50",
]);

/** A part of it: the first part is, of the second only some. */
export const ReadyPart = ready(
  "part",
  "Rent",
  [
    "Rent Joint, in 2 parts , €500 ready in Buffer −€845.00",
    "Landlord Co Joint, Fri 7 Mar , ready in Buffer −€422.50",
    "Landlord Co Joint, Fri 7 Mar , €77.50 ready in Buffer −€422.50",
  ],
  320,
);

export const ReadyMore = ready("more", "Rent", ["2 parts , ready in Buffer"]);

export const ReadyDutch = {
  ...ready(
    "part",
    "Huur",
    ["€ 500 staat klaar op Buffer", "staat klaar op Buffer"],
    320,
  ),
  globals: { language: "nl" },
};
