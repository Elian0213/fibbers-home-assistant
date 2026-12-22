import { expect } from "storybook/test";

import { householdHass } from "../../src/household.js";
import { deepAll, deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Finance Title",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The name of a finance page, its only `h1`, with at most one short fact beside it: today's date, the days until the savings goal, or when a bank was last read. `page` is `today`, `plan`, `past` or `accounts`. Invented household, today is Monday 3 March 2031.",
      },
    },
  },
};

const title = (page) => ({ type: "custom:fibbers-finance-title", page });

export const Today = story(title("today"), {
  hass: householdHass(),
  play: async (ctx) => {
    await shows("Today", "Monday 3 March")(ctx);
    await expect(deepAll(ctx.canvasElement, "h1")).toHaveLength(1);
  },
});

export const Plan = story(title("plan"), {
  hass: householdHass(),
  play: shows("Plan", "211 days to go"),
});

export const Past = story(title("past"), {
  hass: householdHass(),
  play: shows("Past"),
});

export const Accounts = story(title("accounts"), {
  hass: householdHass(),
  play: shows("Accounts", "Updated 38 minutes ago"),
});

/** The sensors aren't there: only the name. */
export const WithoutBridge = story(title("plan"), {
  hass: { ...householdHass(), states: {}, entities: {} },
  play: async (ctx) => {
    await shows("Plan")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("to go");
  },
});

/** At 320 px. */
export const Narrow = story(title("accounts"), {
  hass: householdHass(),
  width: 320,
  play: fits("Accounts", "Updated 38 minutes ago"),
});
