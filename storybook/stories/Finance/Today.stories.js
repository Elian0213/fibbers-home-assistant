import { expect } from "storybook/test";

import {
  DAYS,
  dayBudget,
  householdHass,
  unbooked,
} from "../../src/household.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Today",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What can we spend today? From fibbers-bridge's `sensor.household_day_budget`: a ring with what is left of today's budget, the days to payday, and a button to calculate a spend. The ring opens the sum behind the amount; `tap_action` says where the question about a salary is. Invented household, today is Monday 3 March 2031.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const TODAY = { type: "custom:fibbers-today" };
const ID = "sensor.household_day_budget";
const withDay = (state, options) => householdHass({ [ID]: state }, options);

// The colour of the part of the ring that is left; none when all is spent.
const ringColour = (canvas) =>
  deepAll(canvas, "circle")[1]?.getAttribute("stroke");

/** Something spent: amber, as the budget is far below a usual day. */
export const Filled = story(TODAY, {
  hass: withDay(DAYS.spent),
  play: async (ctx) => {
    await shows(
      "Left today €26 of €42 Payments up to yesterday",
      "18 days to payday",
      "Calculate a spend",
    )(ctx);
    await expect(ringColour(ctx.canvasElement)).toBe("var(--color-amber)");
  },
});

/** A budget near a usual day: green. */
export const UsualDay = story(TODAY, {
  hass: withDay(dayBudget({ budget: 80, spent: 20 })),
  play: async (ctx) => {
    await shows("€60 of €80")(ctx);
    await expect(ringColour(ctx.canvasElement)).toBe("var(--color-accent)");
  },
});

/** Over budget: a full red ring, and what the days from tomorrow get. */
export const OverBudget = story(TODAY, {
  hass: withDay(DAYS.over),
  play: async (ctx) => {
    await shows("−€15 of €42", "From tomorrow €41 a day")(ctx);
    await expect(ringColour(ctx.canvasElement)).toBe("var(--color-red)");
  },
});

/** Everything is spent: an empty ring. */
export const AllSpent = story(TODAY, {
  hass: withDay(dayBudget({ spent: 42.05 })),
  play: async (ctx) => {
    await shows("€0 of €42")(ctx);
    await expect(ringColour(ctx.canvasElement)).toBeUndefined();
  },
});

/** Income to come raises the budget: until when it stays like this. */
export const ChangesLater = story(TODAY, {
  hass: withDay(DAYS.stepped),
  play: shows("€22 of €33", "€33 a day until 7 Mar"),
});

/** In Dutch: until, not through. */
export const ChangesLaterDutch = {
  ...story(TODAY, {
    hass: withDay(DAYS.stepped),
    play: shows("€ 33 per dag tot 7 mrt"),
  }),
  globals: { language: "nl" },
};

const withAttrs = (patch) => {
  const [state, attrs] = dayBudget();
  return withDay([state, { ...attrs, ...patch }]);
};

/** Robin is paid before payday, which is Sam's. */
export const AnotherSalary = story(TODAY, {
  hass: withAttrs({
    incomes: dayBudget()[1].incomes.map((i) =>
      i.person === "Robin" && i.kind === "salary"
        ? { ...i, next_date: "2031-03-07" }
        : i,
    ),
  }),
  play: shows("18 days to payday", "Robin's salary expected in 4 days"),
});

/** A bank wasn't read today: up to which day its payments are in. */
export const NotReadToday = story(TODAY, {
  hass: withAttrs({ reported_until: "2031-03-01" }),
  play: shows("of €42 Payments up to Sat 1 Mar"),
});

/** The same in Dutch, at 360 px. */
export const NotReadTodayDutch = {
  ...story(TODAY, {
    hass: withAttrs({ reported_until: "2031-03-01" }),
    width: 360,
    play: fits("van € 42 Betalingen t/m za 1 mrt"),
  }),
  globals: { language: "nl" },
};

const notBooked = (budget, amounts, today) =>
  withDay([budget[0], { ...budget[1], unbooked: unbooked(amounts, today) }]);

/** Off the balance and not booked yet: in the ring, with how much it is. */
export const NotBooked = story(TODAY, {
  hass: notBooked(dayBudget({ spent: 16 }), { Joint: 16 }, 16),
  play: async (ctx) => {
    await shows("€26 of €42 €16 not booked yet")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Payments up to");
  },
});

/** In light: spent yesterday evening, so it isn't in the ring. */
export const NotBookedYesterday = {
  ...story(TODAY, {
    hass: notBooked(dayBudget(), { Joint: 28, Robin: 9 }),
    play: shows("€42 of €42 €37 not booked yet"),
  }),
  globals: { theme: "light" },
};

/** More than the budget of today. */
export const NotBookedOver = story(TODAY, {
  hass: notBooked(DAYS.over, { Joint: 57 }, 57),
  play: async (ctx) => {
    await shows("−€15 of €42 €57 not booked yet", "From tomorrow €41")(ctx);
    await expect(ringColour(ctx.canvasElement)).toBe("var(--color-red)");
  },
});

/** In Dutch, at 360 px, with a large amount. */
export const NotBookedDutch = {
  ...story(TODAY, {
    hass: notBooked(dayBudget(), { Joint: 1237 }),
    width: 360,
    play: fits("van € 42 € 1.237 nog niet geboekt"),
  }),
  globals: { language: "nl" },
};

/** Nothing open: the line about the payments stays. */
export const NothingOpen = story(TODAY, {
  hass: notBooked(dayBudget(), {}),
  play: shows("Payments up to yesterday"),
});

/** The first three days with bridge 0.10.1 it isn't known: no line, and no €0. */
export const NotKnownYet = story(TODAY, {
  hass: withAttrs({ unbooked: null }),
  play: async (ctx) => {
    await shows("€42 of €42 Payments up to yesterday")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toMatch(/not booked|€0/);
  },
});

const CHECK = { income_check: { question: "q0", person: "Robin" } };

/** An income may be the salary: a way to the question about it. */
export const CheckSalary = story(
  {
    ...TODAY,
    tap_action: { action: "navigate", navigation_path: "/finance/accounts" },
  },
  {
    hass: withAttrs(CHECK),
    play: async ({ canvasElement }) => {
      const { pathname, search } = window.location;
      await press(canvasElement, "Check the salary");
      await expect(window.location.pathname).toBe("/finance/accounts");
      window.history.replaceState(null, "", pathname + search);
    },
  },
);

/** Without `tap_action` it is only said. */
export const CheckSalaryNoAction = story(TODAY, {
  hass: withAttrs(CHECK),
  play: async (ctx) => {
    await shows("Check the salary")(ctx);
    const buttons = deepAll(ctx.canvasElement, "button").map(deepText);
    await expect(buttons.join()).not.toContain("salary");
  },
});

/**
 * A bridge that can't calculate a spend, nor say up to when the bank has
 * reported: no button and no line for it.
 */
export const OlderBridge = story(TODAY, {
  hass: withDay(
    [
      dayBudget()[0],
      { ...dayBudget()[1], reported_until: undefined, yesterday: undefined },
    ],
    { services: { fibbers_bridge: { bank_query: {} } } },
  ),
  play: async (ctx) => {
    await shows("18 days to payday")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("Calculate");
    await expect(text).not.toContain("Payments up to");
  },
});

/** A large amount below zero at 320 px stays inside the ring. */
export const LargeAmount = story(TODAY, {
  hass: withDay(dayBudget({ spent: 12387.72 })),
  width: 320,
  play: async (ctx) => {
    await fits("−€12,346", "Payments up to yesterday")(ctx);
    const amount = deepAll(ctx.canvasElement, "span").find(
      (el) => el.textContent === "−€12,346",
    );
    await expect(amount.scrollWidth).toBeLessThan(212);
  },
});

/** Loading: the sensor has no value yet. */
export const Loading = story(TODAY, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Empty: the sensor is there but has no days yet. */
export const Empty = story(TODAY, {
  hass: withDay(["0", {}]),
  play: shows("The day budget has no days yet."),
});

/** Error: the sensor is unavailable; a retry button. */
export const Error = story(TODAY, {
  hass: withDay(["unavailable", {}]),
  play: shows("Not available", "Try again"),
});

/** The ring opens the sum; Escape closes it and the focus returns. */
export const OpensWhy = story(TODAY, {
  hass: householdHass(),
  play: async (ctx) => {
    const [ring] = deepAll(ctx.canvasElement, "button");
    ring.focus();
    await press(ctx.canvasElement, "Why this amount?");
    await shows("Why €42 a day?", "Goes out")({ canvasElement: document.body });
    const [dialog] = deepAll(document.body, "[role=dialog]");
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    await expect(ring.getRootNode().activeElement).toBe(ring);
  },
});
