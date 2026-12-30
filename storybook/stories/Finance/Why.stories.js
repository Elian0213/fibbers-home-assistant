import { expect, waitFor } from "storybook/test";

import {
  DAYS,
  dayBudget,
  householdHass,
  setAside,
} from "../../src/household.js";
import {
  arrowBack,
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Why",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Why this amount? The window behind the ring of fibbers-today: what comes in and goes out this pay period, what is left, and what that is per day next to a usual day. A line opens what is in it. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const WHY = { type: "custom:fibbers-finance-why" };
const ID = "sensor.household_day_budget";
const withDay = (state) => householdHass({ [ID]: state });

const PARTS = DAYS.parts[1].calculation.parts;

/** The day budget with other lines in its sum. */
const withLines = (change, patch = {}) => {
  const [state, attrs] = dayBudget();
  const { calculation } = attrs;
  return withDay([
    state,
    {
      ...attrs,
      calculation: {
        ...calculation,
        lines: calculation.lines.map(change),
        ...patch,
      },
    },
  ]);
};

/** Unfold these groups, then see what is in them. */
const unfolded =
  (groups, ...texts) =>
  async (ctx) => {
    for (const group of groups) {
      await press(ctx.canvasElement, group);
    }
    await shows(...texts)(ctx);
  };

/** The same amount every day: what is left, divided by the days. */
export const Filled = story(WHY, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "€42 This is what is left, shared over the 18 days until payday.",
      "Came in or still comes +€4,171.85",
      "Sam, salary Received 21 Feb €1,710.00",
      "Care allowance €87.00 received, €87.00 on 7 Mar €174.00",
      "Other Income €36.50, on the accounts €291.35 €327.85",
      "Rent and fixed costs −€1,129.99",
      "Left until payday €756.90",
      "Divided by 18 days €42.05 a day",
      "Your usual: €90.00 a day At that pace it lasts through 10 Mar",
      "Card payments show up the day after.",
    )(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("To pay 7 Mar");
    await unfolded(
      ["Rent and fixed costs"],
      "Rent To pay 7 Mar, in 2 parts −€845.00",
      "Fixed costs €31.00 paid, €253.99 to pay",
    )(ctx);
  },
});

/** Not even today at a usual pace: only what a usual day costs. */
export const NotToday = story(WHY, {
  hass: (() => {
    const [state, attrs] = dayBudget();
    return withDay([state, { ...attrs, lasts_until: null }]);
  })(),
  play: async (ctx) => {
    await shows("Your usual: €90.00 a day")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("At that pace");
  },
});

const withAttrs = (patch) => {
  const [state, attrs] = dayBudget();
  return withDay([state, { ...attrs, ...patch }]);
};

// 37 of the days before is open: it was in what the accounts held.
const OPEN = (() => {
  const { calculation } = dayBudget()[1];
  const at = calculation.lines.findIndex((l) => l.key === "spent") + 1;
  const line = {
    ...calculation.lines[at - 1],
    key: "unbooked",
    amount: -37,
    done: -37,
    done_on: null,
  };
  return withAttrs({
    calculation: {
      ...calculation,
      lines: calculation.lines.toSpliced(at, 0, line),
      total_out: calculation.total_out - 37,
    },
  });
})();

/** Paid and not booked yet: a line under what is spent, with nothing to open. */
export const NotBooked = story(WHY, {
  hass: OPEN,
  play: async (ctx) => {
    await unfolded(["Already spent"], "Paid, not booked yet", "−€37.00")(ctx);
    const buttons = deepAll(ctx.canvasElement, "button").map(deepText);
    await expect(buttons.join()).not.toContain("not booked");
  },
});

/** The first three days it isn't known: no line for it. */
export const NotKnownYet = story(WHY, {
  hass: withAttrs({ unbooked: null }),
  play: async (ctx) => {
    await shows("Already spent")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toMatch(/not booked|€0/);
  },
});

/** Not booked yet in Dutch and light, at 360 px. */
export const NotBookedDutch = {
  ...story(WHY, {
    hass: OPEN,
    width: 360,
    play: async (ctx) => {
      await press(ctx.canvasElement, "Al uitgegeven");
      await fits("Betaald, nog niet geboekt")(ctx);
    },
  }),
  globals: { language: "nl" },
};

/** A bank isn't loaded: nothing to say about when payments show up. */
export const NotReported = story(WHY, {
  hass: withAttrs({ reported_until: null, yesterday: null }),
  play: async (ctx) => {
    await shows("Your usual")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("Card payments");
  },
});

/** Something is spent today. */
export const Spent = story(WHY, {
  hass: withDay(DAYS.spent),
  play: shows("€16.20 of €42.05 spent"),
});

/** An income to come raises the amount later in the period. */
export const TwoParts = story(WHY, {
  hass: withDay(DAYS.parts),
  play: shows(
    "Less until 7 Mar, because Robin's income is not in yet.",
    "3 Mar to 6 Mar, 4 days €32.25 a day",
    "7 Mar to 20 Mar, 14 days €44.85 a day",
  ),
});

/** Two parts with the same amount a day are one. */
export const EqualParts = story(WHY, {
  hass: withDay(
    dayBudget({
      sum: {
        parts: [
          { ...PARTS[0], per_day: 42.05 },
          { ...PARTS[1], per_day: 42.05 },
        ],
      },
    }),
  ),
  play: async (ctx) => {
    await shows("Divided by 18 days €42.05 a day")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("because");
  },
});

/** More goes out than comes in. */
export const NothingLeft = story(WHY, {
  hass: withDay(DAYS.none),
  play: shows(
    "Nothing is free to spend until 21 Mar.",
    "Left until payday −€84.20",
  ),
});

/** Nothing paid yet, one salary late, and money taken out of savings. */
export const ToCome = story(WHY, {
  hass: withLines((l) => {
    const open = { ...l, done: 0, expected: l.amount };
    if (l.key === "salary")
      return { ...open, expected_on: "2031-03-01", late: true };
    if (l.key === "savings")
      return { ...l, amount: 200, done: 200, expected: 0 };
    return l.key === "fixed_costs" ? open : l;
  }),
  play: unfolded(
    ["Rent and fixed costs", "To savings"],
    "Sam, salary Expected 1 Mar, not in yet",
    "Fixed costs To pay, one is late",
    "Savings Taken out 26 Feb +€200.00",
  ),
});

/** Large amounts and long names at 320 px, in Dutch: nothing is cut off. */
export const Narrow = {
  ...story(WHY, {
    hass: withLines(
      (l) => ({
        ...l,
        amount: -12345.67,
        person: l.person && "Alexandrina-Wilhelmina van Oranje-Nassau",
      }),
      { total_in: -12345.67, total_out: -12345.67 },
    ),
    width: 320,
    play: fits("Binnen of komt nog", "−€ 12.345,67", "Alexandrina-Wilhelmina"),
  }),
  globals: { language: "nl" },
};

/** No income is known yet, so no sum: today, and the reason in words. */
export const NoIncomeKnown = story(WHY, {
  hass: (() => {
    const [state, attrs] = DAYS.spent;
    return withDay([state, { ...attrs, calculation: null }]);
  })(),
  play: async (ctx) => {
    await shows("Budget for today €42.05", "until the period ends")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Came in");
  },
});

/** Loading. */
export const Loading = story(WHY, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Error: the sensor is missing. */
export const Error = story(WHY, {
  hass: withDay(["unavailable", {}]),
  play: shows("Try again"),
});

/** A line opens what is in it, and leads back. */
export const OpensBills = story(
  { type: "custom:fibbers-today" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      const dialog = { canvasElement: document.body };
      await press(ctx.canvasElement, "Why this amount?");
      await press(document.body, "Rent and fixed costs");
      await press(document.body, "To pay 7 Mar");
      // Only the rent: that is what the line is about.
      await shows("€845 still to pay.")(dialog);
      await expect(deepText(document.body)).not.toContain("Gridline Energy");
      arrowBack();
      // The group is still unfolded.
      await shows("Why €42 a day?", "To pay 7 Mar")(dialog);
    },
  },
);

// ---- money set aside for the rent --------------------------------------------

/** All of the rent is in Buffer: the line is 0 and still there. */
export const SetAside = story(WHY, {
  hass: householdHass(setAside("all")),
  width: 360,
  sheet: true,
  play: async (ctx) => {
    await press(ctx.canvasElement, "Rent and fixed costs");
    await fits(
      "Rent To pay 7 Mar, in 2 parts −€845.00",
      "Set aside in Buffer €845 for the rent €0.00",
      "Left until payday €756.90",
      "€42.05 a day",
    )(ctx);
    await press(ctx.canvasElement, "Set aside in Buffer");
    await waitFor(() =>
      expect(deepText(document.body)).toContain("Set aside in Buffer: €845.00"),
    );
  },
});

/** A part of it. */
export const SetAsidePart = story(WHY, {
  hass: householdHass(setAside("part")),
  width: 360,
  sheet: true,
  play: async (ctx) => {
    await press(ctx.canvasElement, "Rent and fixed costs");
    await fits("Set aside in Buffer €500 for the rent €0.00")(ctx);
  },
});

/** More than the rent: what is over isn't left to spend. */
export const SetAsideMore = story(WHY, {
  hass: householdHass(setAside("more")),
  width: 320,
  sheet: true,
  play: async (ctx) => {
    await press(ctx.canvasElement, "Rent and fixed costs");
    await fits(
      "Set aside in Buffer €845 for the rent −€155.00",
      "Left until payday €601.90",
      "€33.44 a day",
    )(ctx);
  },
});

/** It moved there, and nothing is left to pay. */
export const SetAsideNothingToPay = story(WHY, {
  hass: withDay(
    (() => {
      const [state, attrs] = setAside("all")[ID];
      const { calculation: sum } = attrs;
      const lines = sum.lines.map((l) =>
        l.key === "set_aside" ? { ...l, expected: 0, amount: -845 } : l,
      );
      return [state, { ...attrs, calculation: { ...sum, lines } }];
    })(),
  ),
  width: 360,
  sheet: true,
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Rent and fixed costs");
    await shows("Set aside in Buffer", "−€845.00")({ canvasElement });
    expect(deepText(canvasElement)).not.toContain("for the rent");
  },
});

export const SetAsideDutch = {
  ...story(WHY, {
    hass: householdHass(setAside("all")),
    width: 320,
    sheet: true,
    play: async (ctx) => {
      await press(ctx.canvasElement, "Huur en vaste lasten");
      await fits("Apart gezet op Buffer € 845 voor de huur € 0,00")(ctx);
    },
  }),
  globals: { language: "nl" },
};
