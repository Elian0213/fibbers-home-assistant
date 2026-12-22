import { expect, waitFor } from "storybook/test";

import { householdHass } from "../../src/household.js";
import { deepAll, deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/What If",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What if we spend more or less? A slider over every whole euro a day; Fibbers Bridge's `bank_budget` says where the savings end on the goal date for each. It starts at the pace since payday, with marks for that pace, what the goal allows and a usual day. With `per_day`, or a bridge without an outlook, it has a few amounts and starts on the most that still reaches the goal. Admin only, as the bridge's command is. Invented household.",
      },
    },
  },
};

const WHAT_IF = { type: "custom:fibbers-what-if" };

// Each story asks other amounts, so none answers from another's cache.
const amounts = (...perDay) => ({ ...WHAT_IF, per_day: perDay });

/** Move the story's slider to `value`. */
const slideTo = (slider, value) => {
  slider.value = value;
  slider.dispatchEvent(new Event("input", { bubbles: true }));
};

/** Filled: it starts at the pace since payday, as the goal card has it. */
export const Filled = story(WHAT_IF, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "We spend per day €93",
      "Goal €66",
      "Your pace €93",
      "Usual €90",
      "€6,488 €5,512 short of the goal",
    )(ctx);
    const [slider] = deepAll(ctx.canvasElement, "input[type=range]");
    await expect(slider.getAttribute("aria-valuetext")).toBe(
      "€93 a day, Your pace",
    );
    slideTo(slider, 66);
    await shows("€66", "€143 above the goal")(ctx);
    slideTo(slider, 67);
    await shows("€67", "€68 short of the goal")(ctx);
    await waitFor(() =>
      expect(slider.getAttribute("aria-valuetext")).toBe("€67 a day"),
    );
  },
});

const ID = "sensor.household_savings";

/** The household with `patch` over the outlook of its savings. */
const withOutlook = (patch) => {
  const { state, attributes } = householdHass().states[ID];
  return householdHass({
    [ID]: [
      state,
      { ...attributes, outlook: patch && { ...attributes.outlook, ...patch } },
    ],
  });
};

/** No pace yet: it starts at what the goal allows. */
export const NoPace = story(WHAT_IF, {
  hass: withOutlook({ pace: null }),
  play: async (ctx) => {
    await shows("We spend per day €66", "Goal €66", "Usual €90")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Your pace");
  },
});

/** Every amount in one call, and never more than the bridge takes. */
export const HighAmounts = {
  ...story(WHAT_IF, {
    hass: withOutlook({
      pace: {
        per_day: 950,
        since: "payday",
        projected: -174381,
        difference: -186381,
      },
    }),
    width: 320,
    play: async (ctx) => {
      await fits("Doel € 66", "Normaal € 90")(ctx);
      const [slider] = deepAll(ctx.canvasElement, "input[type=range]");
      await expect(slider.max).toBe("199");
    },
  }),
  globals: { language: "nl" },
};

/** A bridge without an outlook: ten amounts, from the most that still fits. */
export const OlderBridge = story(WHAT_IF, {
  hass: withOutlook(null),
  play: async (ctx) => {
    await shows(
      "What if?",
      "We spend per day",
      "Saved on 30 Sep",
      "above the goal",
    )(ctx);
    const [slider] = deepAll(ctx.canvasElement, "input[type=range]");
    slideTo(slider, slider.max);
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
