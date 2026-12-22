import { expect } from "storybook/test";

import { DAYS, dayBudget, householdHass } from "../../src/household.js";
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
          "What can we spend today? From fibbers-bridge's `sensor.household_day_budget`: a ring with what is left of today's budget, the days to payday, and a button to calculate a spend. The ring opens the sum behind the amount. Invented household, today is Monday 3 March 2031.",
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
      "Left today €26 of €42",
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

/** A bridge that can't calculate a spend: no button for it. */
export const OlderBridge = story(TODAY, {
  hass: withDay(dayBudget(), {
    services: { fibbers_bridge: { bank_query: {} } },
  }),
  play: async (ctx) => {
    await shows("18 days to payday")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Calculate");
  },
});

/** A large amount below zero at 320 px stays inside the ring. */
export const LargeAmount = story(TODAY, {
  hass: withDay(dayBudget({ spent: 12387.72 })),
  width: 320,
  play: async (ctx) => {
    await fits("−€12,346")(ctx);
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
