import { expect, waitFor } from "storybook/test";

import { answering, householdHass, sync } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Payday Amount Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What one of the later paydays puts in savings, opened from its row in fibbers-savings-circle. Without an amount of its own a payday takes an even share; another amount changes what the others add. Invented household.",
      },
    },
  },
};

const PAYDAY = {
  type: "custom:fibbers-finance-payday-amount",
  date: "2031-04-21",
};

const type = async (canvas, text) => {
  let field;
  await waitFor(() => {
    [field] = deepAll(canvas, "input[type=text]");
    expect(field).toBeTruthy();
  });
  field.focus();
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
};

const saved = [];
const saves = (minutes, changes = {}) =>
  householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, minutes) },
    {
      send: answering({
        set_payday_amount: (request) => {
          saved.push(request);
          return { amount: null, ...request };
        },
        ...changes,
      }),
    },
  );

/** Another amount: what it means for a day, the other paydays and the plan. */
export const Filled = story(PAYDAY, {
  hass: saves(31),
  sheet: true,
  play: async (ctx) => {
    saved.length = 0;
    await shows("The plan, €600", "The most, €2,559")(ctx);
    await type(ctx.canvasElement, "900");
    await shows(
      "Left per day from 21 Mar Now €63.20 €53.52",
      "Each other payday Now €600.00 €550.00",
      "The plan ends on 30 September 2031 €12,000.00",
      "The plan still reaches the goal.",
    )(ctx);
    await press(ctx.canvasElement, "Save");
    await waitFor(() =>
      expect(saved).toEqual([{ date: "2031-04-21", amount: 900 }]),
    );
  },
});

/** The slider says the amount, not only what a day keeps. */
export const ReadOut = story(PAYDAY, {
  hass: saves(37),
  play: async (ctx) => {
    await shows("The plan, €600")(ctx);
    const [bar] = deepAll(ctx.canvasElement, "[role=slider]");
    expect(bar.getAttribute("aria-valuetext")).toBe("€600");
    bar.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    await waitFor(() =>
      expect(bar.getAttribute("aria-valuetext")).toBe("€610"),
    );
  },
});

/** The plan's own amount: the payday takes its share again. */
export const BackToThePlan = story(PAYDAY, {
  hass: saves(32),
  play: async ({ canvasElement }) => {
    saved.length = 0;
    await press(canvasElement, "The most");
    await press(canvasElement, "The plan");
    await press(canvasElement, "Save");
    await waitFor(() => expect(saved).toEqual([{ date: "2031-04-21" }]));
  },
});

/** More than a normal period has. */
export const TooMuch = story(PAYDAY, {
  hass: saves(33),
  play: async (ctx) => {
    await type(ctx.canvasElement, "3000");
    await shows("€440.90 more than is left after the fixed costs.")(ctx);
    expect(deepAll(ctx.canvasElement, "button").at(-1).disabled).toBe(false);
  },
});

const short = (request) => ({
  before: {
    amount: 600,
    chosen: true,
    short: null,
    per_day: 0,
    share_per_payday: null,
    plan_end: 12000,
    plan_short: 0,
  },
  after: {
    amount: request.save,
    chosen: true,
    short: null,
    per_day: 0,
    share_per_payday: null,
    plan_end: 11500,
    plan_short: 500,
  },
  period: { start: "2031-04-21", end: "2031-05-20", days: 30 },
  calculated: 600,
  most: null,
  paydays_left: 7,
  goal_date: "2031-09-30",
});

/** Every payday has an amount, and no income is known: the plan can end too low. */
export const PlanFallsShort = story(PAYDAY, {
  hass: saves(34, { bank_preview: short }),
  play: async (ctx) => {
    await shows("The plan ends €500.00 short of the goal.")(ctx);
    const text = deepText(ctx.canvasElement);
    expect(text).not.toContain("Each other payday");
    // Without a known income nobody knows the most.
    expect(text).not.toContain("The most");
  },
});

/** Someone who may not change it, or a bridge that is offline: the window stays. */
export const NotSaved = story(PAYDAY, {
  hass: saves(35, {
    set_payday_amount: () => {
      throw new globalThis.Error("Not allowed");
    },
  }),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Save");
    await shows("Couldn't save the amount", "Not allowed")(ctx);
  },
});

/** The narrowest phone, in Dutch. */
export const Narrow = {
  ...story(PAYDAY, {
    hass: saves(36),
    width: 320,
    play: async (ctx) => {
      await type(ctx.canvasElement, "12345,67");
      await fits("Elke andere betaaldag", "€ 9.786,57 meer")(ctx);
    },
  }),
  globals: { language: "nl" },
};

/** The payday isn't in the plan any more. */
export const Gone = story(
  { ...PAYDAY, date: "2032-01-21" },
  {
    hass: householdHass(),
    play: shows("This payday is no longer in the plan."),
  },
);
