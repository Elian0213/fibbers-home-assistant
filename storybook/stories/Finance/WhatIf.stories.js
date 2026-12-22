import { expect, waitFor } from "storybook/test";

import { householdHass } from "../../src/household.js";
import { deepAll, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/What If",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What if we spend more or less? A slider over a few daily amounts; Fibbers Bridge's `bank_budget` says where the savings end on the goal date for each. It starts on the most that still reaches the goal. Admin only, as the bridge's command is. Invented household.",
      },
    },
  },
};

const WHAT_IF = { type: "custom:fibbers-what-if" };

// Each story asks other amounts, so none answers from another's cache.
const amounts = (...perDay) => ({ ...WHAT_IF, per_day: perDay });

/** Filled: it starts on the most that still reaches the goal. */
export const Filled = story(WHAT_IF, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "What if?",
      "We spend per day",
      "Saved on 30 Sep",
      "above the goal",
    )(ctx);
    const [slider] = deepAll(ctx.canvasElement, "input[type=range]");
    slider.value = slider.max;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    await shows("€110", "short of the goal")(ctx);
    await waitFor(() =>
      expect(slider.getAttribute("aria-valuetext")).toBe("€110 a day"),
    );
  },
});

/** Far too much a day, on the narrowest phone. */
export const FarShort = story(amounts(1234), {
  hass: householdHass(
    {},
    {
      send: async () => ({
        goal: { goal_date: "2031-09-30", goal: 12000 },
        what_if: [
          { per_day: 1234, projected: -12345.67, difference: -24345.67 },
        ],
      }),
    },
  ),
  width: 320,
  play: fits("−€12,346", "€24,346 short of the goal"),
});

/** Loading: the bridge has not answered yet. */
export const Loading = story(amounts(11, 22), {
  hass: householdHass({}, { send: () => new Promise(() => {}) }),
  play: shows("Loading…"),
});

/** Not an admin: the bridge refuses, and the card says why. */
export const AdminOnly = story(amounts(12, 24), {
  hass: householdHass(
    {},
    {
      send: () =>
        // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
        Promise.reject({ code: "unauthorized", message: "Unauthorized" }),
    },
  ),
  play: shows("Only a Home Assistant admin can see this."),
});

/** Empty: no savings goal, so nothing to measure against. */
export const Empty = story(amounts(13, 26), {
  hass: householdHass({}, { send: async () => ({ goal: null, what_if: [] }) }),
  play: shows("No savings goal is set yet."),
});

/** Error: without Fibbers Bridge. */
export const Error = story(WHAT_IF, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
