import { expect } from "storybook/test";
import { householdHass, never } from "../../src/household.js";
import { pastHass } from "../../src/past-household.js";
import { deepAll, deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Savings Growth",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The savings after each pay period, from zero: what was added is a brighter block on top, what was taken out a dashed one. A tap shows that period on every card of the same `group`. Invented household.",
      },
    },
  },
};

const GROWTH = { type: "custom:fibbers-savings-growth" };
const bars = (el) =>
  deepAll(el, "button[aria-pressed]").filter((b) => b.offsetParent);
const about = (name) => (b) =>
  new RegExp(` ${name}, (added|taken)`).test(deepText(b));
const named = (el, name) => bars(el).find(about(name));

/** The running pay period: the last six on a phone. */
export const Now = story(GROWTH, {
  hass: pastHass(),
  play: async (ctx) => {
    await shows("Savings €7,450")(ctx);
    expect(bars(ctx.canvasElement)).toHaveLength(6);
    expect(deepText(named(ctx.canvasElement, "Jan"))).toContain(
      "+€250 Jan, added to savings, 21 Jan to 20 Feb, €6,450 after it",
    );
  },
});

/** Twelve on a wide card; a tap shows that period and keeps the focus. */
export const Wide = story(
  { ...GROWTH, group: "growth-wide" },
  {
    hass: pastHass(),
    parameters: { frameWidth: "1100px" },
    play: async (ctx) => {
      await shows("Savings €7,450")(ctx);
      expect(bars(ctx.canvasElement)).toHaveLength(12);
      const july = named(ctx.canvasElement, "Jul");
      july.focus();
      july.click();
      await shows("Savings €4,250", "−€200 Jul, taken out of savings")(ctx);
      expect(july.getRootNode().activeElement).toBe(july);
      expect(july.ariaPressed).toBe("true");
    },
  },
);

/** An earlier period, when money was taken out: the six move along. */
export const TakenOut = story(
  { ...GROWTH, group: "growth-taken" },
  {
    hass: pastHass(),
    play: async (ctx) => {
      await shows("Savings €7,450")(ctx);
      deepAll(ctx.canvasElement, "button").find(about("Jul")).click();
      await shows("Savings €4,250")(ctx);
      const shown = bars(ctx.canvasElement);
      expect(shown).toHaveLength(6);
      expect(about("Jul")(shown[0])).toBe(true);
    },
  },
);

/** The amounts above the bars that show. */
const amounts = (el) =>
  bars(el).map((b) => b.querySelector("[style*=font-size]").textContent.trim());

/** One amount doesn't fit, so all are short; the label keeps the full one. */
export const FiveDigits = story(
  { ...GROWTH, count: 9 },
  {
    hass: pastHass((table) => {
      table.savings.values.splice(-3, 3, 3250, -12500, 11000);
      table.savings.after.splice(-3, 3, 28000, 15500, 26500);
      return table;
    }),
    width: 304,
    play: async (ctx) => {
      await fits("Savings €26,500", "−12.5k")(ctx);
      expect(amounts(ctx.canvasElement)).toEqual([
        "+400",
        "+300",
        "+500",
        "+3.3k",
        "−12.5k",
        "+11k",
      ]);
      await shows("−€12,500 Jan, taken out of savings")(ctx);
    },
  },
);

/** As narrow, with amounts that do fit: they stay full. */
export const NarrowThatFits = story(
  { ...GROWTH, count: 11 },
  {
    hass: pastHass((table) => {
      table.savings.values.splice(-1, 1, 100);
      return table;
    }),
    width: 304,
    play: async (ctx) => {
      await fits("+€400", "+€100")(ctx);
    },
  },
);

/** Two pay periods that start in one month have the day too. */
export const SameMonth = story(
  { ...GROWTH, count: 6 },
  {
    hass: pastHass((table) => {
      table.columns[2].start = "2030-11-01";
      table.columns[3].start = "2030-11-30";
      return table;
    }),
    play: shows("1 Nov", "30 Nov"),
  },
);

/** The savings aren't known. */
export const Unknown = story(
  { ...GROWTH, count: 8 },
  {
    hass: pastHass((table) => {
      table.savings.after = table.savings.after.map(() => null);
      return table;
    }),
    play: shows("Savings", "Not known yet"),
  },
);

/** Loading. */
export const Loading = story(
  { ...GROWTH, count: 7 },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...GROWTH, count: 5 },
  {
    hass: pastHass((table) => ({ ...table, columns: [] })),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(GROWTH, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

/** An older bridge doesn't know what was in savings. */
export const OlderBridge = story(
  { ...GROWTH, count: 12 },
  {
    hass: pastHass((table) => {
      delete table.savings.after;
      return table;
    }),
    play: shows("Update Fibbers Bridge to see this."),
  },
);
