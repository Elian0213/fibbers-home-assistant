import { expect } from "storybook/test";
import { answering, householdHass, never } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Month Summary",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What came in during the month the Past page shows, divided over spent, saved and left. The arrows move every Past card of the same `group`; each figure opens its window. Invented household.",
      },
    },
  },
};

const SUMMARY = { type: "custom:fibbers-month-summary" };

/** The household with one month's figures changed: the last complete one. */
const february = (change) =>
  householdHass(
    {},
    {
      send: answering({
        spending_table: (_, table) => {
          const i = table.columns.length - 2;
          Object.entries(change).forEach(([line, value]) => {
            table[line].values[i] = value;
          });
          return table;
        },
      }),
    },
  );

const bars = (canvasElement) => deepAll(canvasElement, "div.h-3");

/** Filled: February 2031. */
export const Filled = story(SUMMARY, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "February 2031",
      "Came in €3,881",
      "Spent €2,152",
      "Saved €1,000",
      "Left €746",
    )(ctx);
    expect(bars(ctx.canvasElement)).toHaveLength(1);
  },
});

/** From 720 px the figures are beside each other. */
export const Wide = story(SUMMARY, {
  hass: householdHass(),
  parameters: { frameWidth: "900px" },
  play: shows("Left €746"),
});

/** By pay period. */
export const ByPeriod = story(
  { ...SUMMARY, basis: "period", group: "summary-periods" },
  { hass: householdHass(), play: shows("From 1 Feb", "Came in €3,881") },
);

/** More went out than came in: no bar, and Left below zero. */
export const MoreOutThanIn = story(
  { ...SUMMARY, count: 12, group: "summary-short" },
  {
    hass: february({ total: 15244.12, left: -12345.67 }),
    width: 320,
    play: async (ctx) => {
      await fits("Spent €15,244", "Left −€12,346")(ctx);
      expect(bars(ctx.canvasElement)).toHaveLength(0);
    },
  },
);

/** Money was taken out of savings: no bar, and Saved below zero. */
export const TakenFromSavings = story(
  { ...SUMMARY, count: 11, group: "summary-taken" },
  {
    hass: february({ savings: -200, left: 1946.28 }),
    play: async (ctx) => {
      await shows("Saved −€200", "Left €1,946")(ctx);
      expect(bars(ctx.canvasElement)).toHaveLength(0);
    },
  },
);

/** An older bridge doesn't report what came in, nor what was left. */
export const OlderBridge = story(
  { ...SUMMARY, count: 10, group: "summary-older" },
  {
    hass: householdHass(
      {},
      {
        send: answering({
          spending_table: (_, { income, left, ...table }) => table,
        }),
      },
    ),
    play: async (ctx) => {
      await shows("Spent €2,152", "Saved €1,000")(ctx);
      const text = deepText(ctx.canvasElement);
      expect(text).not.toContain("Came in");
      expect(text).not.toContain("Left");
    },
  },
);

/** A bridge that doesn't say what adds up to Left: it is no button. */
export const LeftWithoutSum = story(
  { ...SUMMARY, count: 9, group: "summary-no-sum" },
  {
    hass: householdHass(
      {},
      {
        send: answering({
          spending_table: (_, { left, ...table }) => ({
            ...table,
            left: { values: left.values },
          }),
        }),
      },
    ),
    play: async (ctx) => {
      await shows("Left €746")(ctx);
      const buttons = deepAll(ctx.canvasElement, "li button").map(deepText);
      expect(buttons).toHaveLength(3);
      expect(buttons.join()).not.toContain("Left");
    },
  },
);

/** Money that went to other pots is the empty end of the bar. */
export const ToOtherPots = story(
  { ...SUMMARY, count: 8, group: "summary-pots" },
  {
    hass: february({ total: 1152.17, left: 746.28 }),
    play: async (ctx) => {
      await shows("Spent €1,152")(ctx);
      const [bar] = bars(ctx.canvasElement);
      expect([...bar.children].map((el) => el.className)).toEqual([
        "bg-muted",
        "bg-blue",
        "bg-accent",
        "bg-track",
      ]);
    },
  },
);

/** The arrows step through the months and stop at the running one. */
export const NextMonth = story(
  { ...SUMMARY, group: "summary-next" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("February 2031")(ctx);
      const [, next] = deepAll(ctx.canvasElement, "button");
      next.click();
      await shows("March 2031", "Spent €158")(ctx);
      expect(next.disabled).toBe(true);
    },
  },
);

/** Loading. */
export const Loading = story(
  { ...SUMMARY, count: 7, group: "summary-loading" },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...SUMMARY, count: 5, group: "summary-empty" },
  {
    hass: householdHass(
      {},
      {
        send: answering({
          spending_table: (_, table) => ({ ...table, columns: [] }),
        }),
      },
    ),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(SUMMARY, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

/** Each figure opens its window. */
const opens = (figure, ...texts) =>
  story(
    { ...SUMMARY, group: "summary-opens" },
    {
      hass: householdHass(),
      play: async (ctx) => {
        await press(ctx.canvasElement, figure);
        await shows(...texts)({ canvasElement: document.body });
        const [close] = deepAll(document.body, "[role=dialog] button");
        close.click();
      },
    },
  );

export const OpensIncome = opens(
  "Came in",
  "€3,880.50 came in",
  "February 2031, as usual",
  "Northwind Ltd",
);
export const OpensSpent = opens("Spent", "Spent: €2,152.17", "February 2031");
export const OpensSavings = opens("Saved", "€7,450.00 saved", "Trip pot");
export const OpensLeft = opens(
  "Left",
  "Left: €746.28",
  "February 2031",
  "Paid back +€24.95",
);
