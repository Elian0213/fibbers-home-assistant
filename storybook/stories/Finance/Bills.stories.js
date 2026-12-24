import { expect, waitFor } from "storybook/test";

import { dayBudget, householdHass, setAside } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Bills",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The next five bills of this pay period, a late one marked; the parts of one bill on a day are one row. A row or the button opens every bill of the period: to pay per week, paid, or all, with bills that belong together in a row that unfolds. Invented household.",
      },
    },
  },
};

const BILLS = { type: "custom:fibbers-bills" };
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

/** Filled: the next bills by date, the late one marked, the rent as one. */
export const Filled = story(BILLS, {
  hass: householdHass(),
  play: shows(
    "Upcoming fixed costs €1,099",
    "1 Mar Blinkfone Late €24",
    "Haven Insurance",
    "7 Mar Rent €845",
    "All 9 fixed costs",
  ),
});

/** A row opens the window. */
export const Opens = story(BILLS, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Haven Insurance");
    await waitFor(() => {
      const text = deepText(document.body);
      expect(text).toContain("€1,098.99 in fixed costs");
      expect(text).toContain("Still to pay until 20 Mar");
    });
  },
});

/** A long name and a large amount, on the narrowest phone. */
export const Narrow = story(BILLS, {
  hass: withBills(long),
  width: 320,
  play: fits("Late €12,346", "1 fixed cost"),
});

/** Every bill is paid. */
export const AllPaid = story(BILLS, {
  hass: withBills(paid),
  play: shows("All fixed costs of this period are paid.", "All 9 fixed costs"),
});

/** Loading. */
export const Loading = story(BILLS, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no bills in this period. */
export const Empty = story(BILLS, {
  hass: withBills([]),
  play: shows("No fixed costs this period."),
});

/** Error. */
export const Error = story(BILLS, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});

/** The window: per week, and the bank fees unfold in place. */
export const Window = story(WINDOW, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "Late €24.00",
      "2 days late",
      "This week €963.40",
      "Fri 7 Mar, in 2 parts",
      "10 Mar to 16 Mar €105.19",
      "Mon 17 Mar to Tue 18 Mar, 2 payments",
    )(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Example Bank");
    await press(ctx.canvasElement, "Bank fees");
    await shows("Example Bank")(ctx);
    const open = deepAll(ctx.canvasElement, "[aria-expanded=true]");
    expect(open.map((b) => deepText(b)).join()).toContain("Bank fees");
  },
});

/** The window with everything: what is paid comes last. */
export const WindowAll = story(
  { ...WINDOW, filter: "all" },
  {
    hass: householdHass(),
    play: shows("Late", "After that", "Paid since 21 Feb €31.00"),
  },
);

/** Its day has passed and the bank shows no payment. */
export const WindowNotSeen = story(WINDOW, {
  hass: withBills([
    { ...ATTRS.fixed_costs_due[1], status: "open", days_late: 0 },
  ]),
  play: shows("This week", "due Sat 1 Mar, no payment seen yet"),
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

const ready = (name, text, width = 360) =>
  story(WINDOW, {
    hass: householdHass(setAside(name)),
    width,
    sheet: true,
    play: fits(...text),
  });

/** The rent is ready, together and per part. */
export const Ready = ready("all", [
  "Rent Fri 7 Mar, in 2 parts , ready in Buffer €845.00",
  "Landlord Co Fri 7 Mar, Joint , ready in Buffer €422.50",
]);

/** A part of it: the first part is, of the second only some. */
export const ReadyPart = ready(
  "part",
  [
    "Rent Fri 7 Mar, in 2 parts , €500 ready in Buffer €845.00",
    "Landlord Co Fri 7 Mar, Joint , ready in Buffer €422.50",
    "Landlord Co Fri 7 Mar, Joint , €77.50 ready in Buffer €422.50",
  ],
  320,
);

export const ReadyMore = ready("more", ["2 parts , ready in Buffer"]);

export const ReadyDutch = {
  ...ready(
    "part",
    ["€ 500 staat klaar op Buffer", "staat klaar op Buffer"],
    320,
  ),
  globals: { language: "nl" },
};

export const ReadyLight = {
  ...ready("part", ["€500 ready in Buffer"]),
  globals: { theme: "light" },
};
