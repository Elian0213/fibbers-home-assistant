import { expect, userEvent, waitFor } from "storybook/test";

import { dayBudget, householdHass } from "../../src/household.js";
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
  title: "Cards/Finance/Plan Links",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Opens what is behind the plan: the savings in and out, the fixed costs and what is still coming in. Invented household.",
      },
    },
  },
};

const LINKS = { type: "custom:fibbers-plan-links" };
const COMING_IN = { type: "custom:fibbers-finance-coming-in" };
const ID = "sensor.household_day_budget";

const [LEFT, ATTRS] = dayBudget();
const withIncomes = (incomes) =>
  householdHass({ [ID]: [LEFT, { ...ATTRS, incomes }] });

const dialogText = () =>
  deepAll(document.body, "[role=dialog]").map(deepText).join(" ");

const opens = (link, text) =>
  story(LINKS, {
    hass: householdHass(),
    width: 360,
    play: async ({ canvasElement }) => {
      await press(canvasElement, link);
      await waitFor(() => expect(dialogText()).toContain(text));
      await closeDialog();
    },
  });

/** Filled: three rows. */
export const Filled = story(LINKS, {
  hass: householdHass(),
  width: 360,
  play: fits("Savings, in and out", "Fixed costs", "Coming in"),
});

/** Wide: three columns. */
export const Wide = story(LINKS, {
  hass: householdHass(),
  width: 1200,
  play: async ({ canvasElement }) => {
    await shows("Coming in")({ canvasElement });
    const tops = deepAll(canvasElement, "li").map(
      (li) => li.getBoundingClientRect().top,
    );
    expect(new Set(tops).size).toBe(1);
  },
});

export const OpensSavings = opens("Savings, in and out", "With your usual day");
export const OpensBills = opens("Fixed costs", "Gridline Energy");

/** Coming in: the focus goes in, Escape closes it and gives the focus back. */
export const OpensComingIn = story(LINKS, {
  hass: householdHass(),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("Coming in")({ canvasElement });
    const link = deepAll(canvasElement, "button").at(-1);
    link.focus();
    link.click();
    await waitFor(() => expect(dialogText()).toContain("Sam, salary"));
    await waitFor(() =>
      expect(document.activeElement?.localName).toBe("fibbers-window"),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(link.getRootNode().activeElement).toBe(link));
  },
});

/** The narrowest phone. */
export const Narrow = story(LINKS, {
  hass: householdHass(),
  width: 320,
  play: fits("Savings, in and out"),
});

/** Dutch. */
export const Dutch = {
  ...story(LINKS, {
    hass: householdHass(),
    width: 320,
    play: fits("Sparen, in en uit", "Vaste lasten", "Komt binnen"),
  }),
  globals: { language: "nl" },
};

/** Light. */
export const Light = {
  ...story(LINKS, { hass: householdHass(), width: 360 }),
  globals: { theme: "light" },
};

/** Loading. */
export const Loading = story(LINKS, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: the bridge has no day budget yet. */
export const Empty = story(LINKS, {
  hass: householdHass({ [ID]: [LEFT, {}] }),
  play: shows("Not known yet"),
});

/** Error. */
export const Error = story(LINKS, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});

/** The window with what is coming in. */
export const ComingIn = story(COMING_IN, {
  hass: householdHass(),
  width: 360,
  sheet: true,
  play: fits(
    "7 Mar Care allowance, Robin +€87",
    "21 Mar Sam, salary +€1,710",
    "28 Mar Robin, salary +€1,960",
  ),
});

/** A row opens what came in this pay period. */
export const ComingInOpens = story(COMING_IN, {
  hass: householdHass(),
  width: 360,
  sheet: true,
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Sam, salary");
    await waitFor(() => expect(dialogText()).toContain("From 21 Feb"));
    await closeDialog();
  },
});

/** Dutch, late, on the narrowest phone. */
export const ComingInLateDutch = {
  ...story(COMING_IN, {
    hass: withIncomes([{ ...ATTRS.incomes[0], late: true }]),
    width: 320,
    sheet: true,
    play: fits("Robin"),
  }),
  globals: { language: "nl" },
};

/** No income is known. */
export const ComingInEmpty = story(COMING_IN, {
  hass: withIncomes([]),
  play: shows("No income is known yet."),
});
