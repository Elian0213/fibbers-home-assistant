import { expect } from "storybook/test";
import { answering, householdHass, never } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Month Table Dialog",
  tags: ["autodocs"],
  parameters: {
    frameWidth: "760px",
    docs: {
      description: {
        component:
          "Every category month by month. From 640 px a table with the usual month first and then the newest, which may scroll sideways; on a phone one month at a time with arrows. Invented household.",
      },
    },
  },
};

const TABLE = { type: "custom:fibbers-finance-month-table" };

const PHONE = { globals: { viewport: { value: "mobile1" } } };

const withTable = (change) =>
  householdHass({}, { send: answering({ spending_table: change }) });

const columns = (canvasElement) =>
  deepAll(canvasElement, "thead th").map((th) => deepText(th).trim());

/** Filled: thirteen months. */
export const Filled = story(TABLE, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows("Groceries €428 €85 €486 ↓€234", "Total", "To savings")(ctx);
    expect(columns(ctx.canvasElement).slice(0, 4)).toEqual([
      "Category",
      "Usual",
      "Mar",
      "Feb",
    ]);
  },
});

/** The last six months, with the same usual month. */
export const SixMonths = story(TABLE, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "6 months");
    await shows("Groceries €428")(ctx);
    expect(columns(ctx.canvasElement)).toHaveLength(8);
  },
});

/** Pay periods in place of months. */
export const PayPeriods = story(TABLE, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Pay periods");
    await shows("1 Feb")(ctx);
  },
});

/** On a phone: one month, compared with usual in words. */
export const OnAPhone = {
  ...story(TABLE, {
    hass: householdHass(),
    width: 320,
    sheet: true,
    play: async (ctx) => {
      await fits(
        "February 2031",
        "€2,152 spent. Shopping and Eating out are €128 over usual together.",
        "Shopping €263.85 €84 more",
        "€26 less",
        "To savings Not counted as spent €1,000",
      )(ctx);
      const [previous] = deepAll(ctx.canvasElement, "button");
      previous.click();
      await shows("January 2031", "€1,526 spent.")(ctx);
    },
  }),
  ...PHONE,
};

/** Long names and large amounts on the narrowest phone. */
export const LongNames = {
  ...story(
    { ...TABLE, count: 11 },
    {
      hass: withTable((_, table) => ({
        ...table,
        rows: table.rows.map((row) => ({
          ...row,
          label: `${row.label} and everything else that belongs to it`,
          values: row.values.map(() => 12345.67),
        })),
        savings: {
          ...table.savings,
          values: table.savings.values.map(() => -12345.67),
        },
      })),
      width: 320,
      sheet: true,
      play: fits("Groceries and everything", "Not counted as spent −€12,346"),
    },
  ),
  ...PHONE,
};

/**
 * A category called the same as everything fixed is "Other bills", and an
 * arrow the whole euros don't show is left out.
 */
export const OtherBills = story(
  { ...TABLE, count: 10 },
  {
    hass: withTable((_, table) => ({
      ...table,
      rows: table.rows
        .filter((row) => row.category === "utilities")
        .map((row) => ({
          ...row,
          label: "Fixed costs",
          values: row.values.map(() => 152.6),
          flags: row.flags.map(() => "above"),
        })),
    })),
    play: async (ctx) => {
      await shows("Other bills €153 €153")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("↑€153");
    },
  },
);

/** Loading. */
export const Loading = story(
  { ...TABLE, count: 7 },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Empty. */
export const Empty = story(
  { ...TABLE, count: 5 },
  {
    hass: withTable((_, table) => ({ ...table, columns: [] })),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(TABLE, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
