import { expect, userEvent, waitFor } from "storybook/test";

import data from "../../src/household.json";
import { householdHass } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Transfer Plan",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The transfers to savings until the goal date, with the savings after each: what is moved, what this period still has to save and one per payday. Under 600 px it shows four until the button shows the rest. The amount of this period can be changed when Fibbers Bridge can work out what that does. Invented household.",
      },
    },
  },
};

const PLAN = { type: "custom:fibbers-transfer-plan" };
const ID = "sensor.household_savings";

const SAVINGS = householdHass().states[ID];
const withSavings = (attributes, options) =>
  householdHass(
    { [ID]: [SAVINGS.state, { ...SAVINGS.attributes, ...attributes }] },
    options,
  );

const visibleRows = (canvas) =>
  deepAll(canvas, "li").filter((li) => li.getClientRects().length);

/** Filled: one moved, the next one and a payday each month. */
export const Filled = story(PLAN, {
  hass: householdHass(),
  play: shows("Transfers", "Moved", "+€1,000", "Next", "7 Mar", "+€350"),
});

/** On a phone: four transfers, then all of them. */
export const ShowAll = story(PLAN, {
  hass: householdHass(),
  width: 360,
  play: async (ctx) => {
    await fits("Show all 9")(ctx);
    expect(visibleRows(ctx.canvasElement)).toHaveLength(4);
    await press(ctx.canvasElement, "Show all 9");
    await waitFor(() => expect(visibleRows(ctx.canvasElement)).toHaveLength(9));
    expect(deepText(ctx.canvasElement)).not.toContain("Show all");
  },
});

/** Change amount opens its window; Escape gives the focus back. */
export const ChangeAmount = story(PLAN, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    const [button] = await waitFor(() => {
      const found = deepAll(canvasElement, "button").filter((b) =>
        deepText(b).includes("Change amount"),
      );
      expect(found).toHaveLength(1);
      return found;
    });
    button.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => {
      const text = deepText(document.body);
      expect(text).toContain("Until payday on 21 Mar");
      expect(text).toContain("What that means");
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(button.matches(":focus")).toBe(true));
  },
});

/** An older bridge: what the goal needs per payday, and nothing to change. */
export const OlderBridge = story(PLAN, {
  hass: withSavings({ plan: undefined }, { services: {} }),
  play: async (ctx) => {
    await shows("Now", "+€350", "21 Mar", "+€600")(ctx);
    const text = deepText(ctx.canvasElement);
    expect(text).not.toContain("Saved after");
    expect(text).not.toContain("Change amount");
  },
});

/** Some of what was moved is taken out again. */
export const PartlyTakenOut = story(PLAN, {
  hass: withSavings({
    plan: SAVINGS.attributes.plan.map((m) =>
      m.done ? { ...m, taken_out: 200 } : m,
    ),
  }),
  width: 360,
  play: fits("26 Feb +€1,000 , €200 taken out"),
});

/** Money taken out of savings, on the narrowest phone. */
export const TakenOut = story(PLAN, {
  hass: withSavings({
    plan: [
      { date: "2031-02-26", amount: -12345.67, done: true, after: -12345.67 },
      { date: data.moveOn, amount: 123456.78, done: false, after: 111111.11 },
    ],
  }),
  width: 320,
  play: fits("−€12,346", "+€123,457", "€111,111"),
});

/** Loading. */
export const Loading = story(PLAN, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no goal set. */
export const Empty = story(PLAN, {
  hass: withSavings({ goal: null }),
  play: shows("No savings goal is set yet."),
});

/** No paydays left before the goal date. */
export const NoPaydays = story(PLAN, {
  hass: withSavings({
    plan: [],
    needed_this_period: 0,
    paydays_remaining: [],
  }),
  play: shows("No paydays are left before the goal date."),
});

/** Error. */
export const Error = story(PLAN, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
