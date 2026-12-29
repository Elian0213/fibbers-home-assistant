import { expect, fn, waitFor } from "storybook/test";

import { dayBudget, householdHass } from "../../src/household.js";
import { deepAll, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Save Amount Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The save-amount dialog, from fibbers-savings-circle and fibbers-money-flow: how much still goes to savings this pay period. Fibbers Bridge's `bank_preview` says what an amount means before it is saved. Saving sets the bridge's number; the amount of the plan presses its button to go back to it. Invented household.",
      },
    },
  },
};

const SAVE = { type: "custom:fibbers-finance-save-amount" };
const ID = "sensor.household_day_budget";
const [LEFT, ATTRS] = dayBudget();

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

const saving = (callService) => ({ ...householdHass(), callService });

const setValue = fn(async () => {});

/** Another amount: what it means, then the bridge's number. */
export const Filled = story(SAVE, {
  hass: saving(setValue),
  play: async (ctx) => {
    await shows("€42 a day left", "The plan, €350", "The most, €1,106")(ctx);
    await type(ctx.canvasElement, "500");
    await shows(
      "Saved this period Now €1,000.00 €1,500.00",
      "Left per day Now €42.05 €33.72",
      "7 paydays until 30 September 2031 €578.57",
      "Your fixed costs are covered.",
    )(ctx);
    await press(ctx.canvasElement, "Save");
    await waitFor(() =>
      expect(setValue).toHaveBeenCalledWith("number", "set_value", {
        entity_id: "number.household_save_this_period",
        value: 500,
      }),
    );
  },
});

const reset = fn(async () => {});

/** The plan's own amount goes back to following the plan. */
export const FollowThePlan = story(SAVE, {
  hass: saving(reset),
  play: async ({ canvasElement }) => {
    await press(canvasElement, "The most");
    await press(canvasElement, "The plan");
    await press(canvasElement, "Save");
    await waitFor(() =>
      expect(reset).toHaveBeenCalledWith("button", "press", {
        entity_id: "button.household_use_the_calculated_amount",
      }),
    );
  },
});

/** Too much for the fixed costs: a warning, and saving stays possible. */
export const TooMuch = story(SAVE, {
  hass: householdHass(),
  play: async (ctx) => {
    await type(ctx.canvasElement, "1200");
    await shows("€93.10 short for the fixed costs until 21 Mar.")(ctx);
    const save = deepAll(ctx.canvasElement, "button").at(-1);
    expect(save.disabled).toBe(false);
  },
});

/** No amount in the field: nothing to save. */
export const NotAnAmount = story(SAVE, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    await type(canvasElement, "a lot");
    await waitFor(() =>
      expect(deepAll(canvasElement, "button").at(-1).disabled).toBe(true),
    );
  },
});

/** Saving fails: the window stays, with the reason. */
export const NotSaved = story(SAVE, {
  hass: saving(async () => {
    // eslint-disable-next-line no-throw-literal -- Home Assistant rejects with a plain object
    throw { code: "home_assistant_error", message: "The bridge is offline" };
  }),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Save");
    await shows("Couldn't save the amount: The bridge is offline")(ctx);
  },
});

/** Large amounts, on the narrowest phone. */
export const Narrow = story(SAVE, {
  hass: householdHass(),
  width: 320,
  play: async (ctx) => {
    await type(ctx.canvasElement, "13452.57");
    await fits("€12,345.67 short", "€14,452.57")(ctx);
  },
});

/** Loading: the bridge has not answered yet. */
export const Loading = story(SAVE, {
  hass: householdHass({}, { send: () => new Promise(() => {}) }),
  play: shows("Loading…"),
});

/** Empty: no savings goal. */
export const Empty = story(SAVE, {
  hass: householdHass({ [ID]: [LEFT, { ...ATTRS, saving: null }] }),
  play: shows("No savings goal is set yet."),
});

/** Error: the bridge can't work the amount out. */
export const Error = story(SAVE, {
  hass: householdHass(
    {},
    {
      send: async () => {
        throw new globalThis.Error("Not loaded");
      },
    },
  ),
  play: shows("Not loaded", "Try again"),
});
