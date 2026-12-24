import { expect } from "storybook/test";
import { householdHass, never } from "../../src/household.js";
import { pastHass } from "../../src/past-household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Category Trend",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Where the money of the pay period shown went, the largest category first: how it compares with usual, and what it took in six pay periods. A row opens its window. Invented household.",
      },
    },
  },
};

const TREND = { type: "custom:fibbers-category-trend" };
const rows = (el) => deepAll(el, "li > button");
const text = (el) => deepText(el).replace(/\s+/g, " ").trim();

/** Show another pay period, as the other cards of the page do. */
const at = (start, ...texts) => ({
  group: `trend-${start}`,
  play: async (ctx) => {
    const other = document.createElement("fibbers-savings-growth");
    other.setConfig({
      type: "custom:fibbers-savings-growth",
      group: `trend-${start}`,
    });
    other.month.select(start);
    await shows(...texts)(ctx);
  },
});
const earlier = (start, ...texts) => {
  const { group, play } = at(start, ...texts);
  return story({ ...TREND, group }, { hass: pastHass(), play });
};

/** The running pay period: what is left of usual, and the rent to come. */
export const Now = story(TREND, {
  hass: pastHass(),
  play: async (ctx) => {
    await shows("Where it went", "last 6 pay periods")(ctx);
    expect(rows(ctx.canvasElement).map(text)).toEqual([
      "Groceries €57 left of €428 €371",
      "Shopping €35 over usual €215",
      "Eating out €9 over usual €136",
      "Transport €52 left of €151 €99",
      "Other €2 left of €63 €62",
      "Hobbies €26 left of €71 €45",
      "Utilities €122 left of €153 €31",
      "Rent €845 on 7 Mar €0",
    ]);
  },
});

/** A finished one. */
export const Earlier = earlier("2030-07-21", "as usual", "€45 more", "€173");

/** The oldest one: the first six bars, and this is the first. */
export const Oldest = earlier("2030-02-21", "€84 more", "€26 less");

/** Two columns on a wide card. */
export const Wide = story(TREND, {
  hass: pastHass(),
  parameters: { frameWidth: "1100px" },
  play: shows("€57 left of €428"),
});

/** More than eight: a button shows the rest in place. */
export const Fourteen = story(
  { ...TREND, count: 12 },
  {
    hass: pastHass((table) => {
      const more = [
        "Pets",
        "Garden",
        "Gifts",
        "Clothes",
        "Bank fees",
        "Day trips",
      ];
      table.rows.push(
        ...more.map((label, i) => ({
          ...table.rows[7],
          category: label,
          label,
          values: table.rows[7].values.map((v) => v / (i + 2)),
        })),
      );
      return table;
    }),
    play: async (ctx) => {
      await shows("All 14")(ctx);
      expect(rows(ctx.canvasElement)).toHaveLength(8);
      await press(ctx.canvasElement, "All 14");
      await shows("Day trips", "Only the largest")(ctx);
      expect(rows(ctx.canvasElement)).toHaveLength(14);
    },
  },
);

/** The first pay period: nothing is usual yet. */
export const NoUsual = story(
  { ...TREND, count: 1 },
  {
    hass: pastHass((table) => {
      table.rows.forEach((row) => {
        row.average = null;
      });
      return table;
    }),
    play: async (ctx) => {
      await shows("Groceries", "€371")(ctx);
      expect(text(rows(ctx.canvasElement)[0])).toBe("Groceries €371");
    },
  },
);

/** Five digits and a long name on the narrowest phone. */
export const FiveDigits = story(
  { ...TREND, count: 9 },
  {
    hass: pastHass((table) => {
      table.rows[1].label = "Groceries and household supplies";
      table.rows[1].values.splice(-1, 1, 12345.67);
      return table;
    }),
    width: 304,
    play: fits("€12,346", "€11,917 over usual"),
  },
);

/** No payments in this pay period. */
export const Nothing = story(
  { ...TREND, count: 3 },
  {
    hass: pastHass((table) => ({ ...table, rows: [] })),
    play: shows("Nothing was spent in this pay period."),
  },
);

/** Loading. */
export const Loading = story(
  { ...TREND, count: 7 },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Error: without Fibbers Bridge. */
export const Error = story(TREND, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
