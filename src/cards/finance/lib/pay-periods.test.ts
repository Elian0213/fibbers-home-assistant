import { describe, expect, test } from "bun:test";

import type { SpendingTableResult, UsualFlag } from "../bank-api";
import EXAMPLES from "./fixtures/past-accounts.json";
import {
  againstUsual,
  amountForm,
  barLabels,
  growthBars,
  periodsAgo,
  shownPeriods,
  trendRows,
  yearNeeded,
  type Against,
} from "./pay-periods";
import { readMonths } from "./spending";

const PERIODS = EXAMPLES.pay_periods;
const LAST = PERIODS.length - 1;
const RENT = { category: "Rent", amount: 845, date: "2031-03-07" };

/** The bridge's own rule, to give the invented table its flags. */
const flag = (value: number, usual: number, i: number): UsualFlag => {
  if (i === LAST) return null;
  const margin = Math.max(usual / 4, 10);
  if (value - usual > margin) return "above";
  return usual - value > margin ? "below" : "normal";
};

const line = (values: number[], average: number) => ({
  values,
  average,
  flags: values.map((v, i) => flag(v, average, i)),
  total: 0,
  total_with_partial: 0,
});

const zeros = PERIODS.map(() => 0);

/** The examples as `spending_table` gives them. */
const TABLE: SpendingTableResult = {
  basis: "period",
  columns: PERIODS.map((p, i) => ({
    key: p.start,
    start: p.start,
    end: i === LAST ? "2031-03-03" : p.end,
    partial: i === LAST,
  })),
  rows: Object.entries(EXAMPLES.usual).map(([label, usual]) => ({
    category: label,
    label,
    icon: "mdi:tag",
    ...line(
      PERIODS.map(
        (p) => p.categories.find((c) => c.category === label)?.amount ?? 0,
      ),
      usual,
    ),
  })),
  total: line(
    PERIODS.map((p) => p.spent),
    2018.26,
  ),
  income: line(
    PERIODS.map((p) => p.came_in),
    3912,
  ),
  came_in: line(
    PERIODS.map((p) => p.came_in),
    3912,
  ),
  savings: {
    ...line(
      PERIODS.map((p) => p.saved),
      337.5,
    ),
    in: zeros,
    out: zeros,
    after: PERIODS.map((p) => p.savings_after),
  },
  left: {
    values: zeros,
    lines: {
      income: zeros,
      reimbursed: zeros,
      spent: zeros,
      savings: zeros,
      other_pots: zeros,
    },
  },
  threshold: { pct: 25, min: 10 },
};

/** The answer as the examples write it. */
function says(a: Against): string {
  switch (a.is) {
    case "usual":
      return "as usual";
    case "left":
      return `€${a.amount} left of €${a.usual}`;
    case "over":
      return `€${a.amount} over usual`;
    case "due":
      return `€${a.amount} on 7 Mar`;
    default:
      return `€${a.amount} ${a.is}`;
  }
}

describe("how a category compares", () => {
  PERIODS.forEach((period, i) => {
    test(`the pay period from ${period.start}`, () => {
      const rows = trendRows(TABLE, i, i === LAST ? [RENT] : []);
      expect(
        rows.map(({ label, value, against }) => [
          label,
          value,
          against && says(against),
        ]),
      ).toEqual(period.categories.map((c) => [c.category, c.amount, c.says]));
    });
  });

  test("nothing without a usual amount", () => {
    const now = { value: 12, average: null, flag: null, partial: true };
    expect(againstUsual(now)).toBeNull();
    expect(againstUsual({ ...now, average: 0 })).toBeNull();
    expect(againstUsual({ ...now, partial: false })).toBeNull();
  });

  test("exactly the usual amount is not over it", () => {
    const now = { average: 100, flag: null, partial: true };
    expect(againstUsual({ ...now, value: 100 })).toEqual({
      is: "left",
      amount: 0,
      usual: 100,
    });
    expect(againstUsual({ ...now, value: 100.4 })?.is).toBe("left");
    expect(againstUsual({ ...now, value: 100.6 })?.is).toBe("over");
  });
});

describe("the bars of a category", () => {
  test("the six up to the period shown, that one marked", () => {
    const [groceries] = trendRows(TABLE, LAST, []);
    expect(groceries.bars).toEqual([246, 303, 443, 623, 234, 371.4]);
    expect(groceries.shown).toBe(5);
  });

  test("the first six when there are fewer before it", () => {
    const rent = trendRows(TABLE, 1, []).find((r) => r.label === "Groceries")!;
    expect(rent.bars).toEqual([485.96, 410, 370, 452, 595, 441]);
    expect(rent.shown).toBe(1);
  });

  test("red above usual, also while the period runs", () => {
    const over = (i: number): string[] =>
      trendRows(TABLE, i, [])
        .filter((r) => r.over)
        .map((r) => r.label);
    expect(over(LAST)).toEqual(["Shopping", "Eating out"]);
    expect(over(5)).toEqual(["Eating out"]);
  });

  test("a category without spending in the six and without a usual is left out", () => {
    const empty = { ...TABLE.rows[0], label: "Snacks", category: "snacks" };
    const none = { ...empty, ...line(zeros, 0) };
    const usual = { ...empty, label: "Trips", ...line(zeros, 20) };
    const table = { ...TABLE, rows: [none, usual] };
    expect(trendRows(table, LAST, []).map((r) => r.label)).toEqual(["Trips"]);
  });
});

describe("the savings per pay period", () => {
  const months = readMonths(TABLE);

  test("each bar is what was there, with what was added or taken", () => {
    const bars = growthBars(TABLE);
    expect(bars.map((b) => [b.after, b.change])).toEqual(
      PERIODS.map((p) => [p.savings_after, p.saved]),
    );
    const top = 7450;
    expect(bars[LAST]).toMatchObject({
      rest: 6450 / top,
      block: 1000 / top,
      taken: false,
    });
    // 200 was taken out: the block stands on what is left.
    expect(bars[5]).toMatchObject({
      rest: 4250 / top,
      block: 200 / top,
      taken: true,
    });
    expect(bars[3]).toMatchObject({ change: 0, block: 0 });
  });

  test("no bars while the balance isn't known, or from an older bridge", () => {
    const { after, ...old } = TABLE.savings;
    expect(growthBars({ ...TABLE, savings: old })).toEqual([]);
    const unknown = { ...old, after: after!.map(() => null) };
    expect(growthBars({ ...TABLE, savings: unknown })).toEqual([]);
  });

  test("six on a phone and twelve on a desktop move along", () => {
    expect(shownPeriods(13, 12, 6)).toEqual([7, 12]);
    expect(shownPeriods(13, 5, 6)).toEqual([5, 10]);
    expect(shownPeriods(13, 12, 12)).toEqual([1, 12]);
    expect(shownPeriods(13, 0, 12)).toEqual([0, 11]);
    expect(shownPeriods(3, 2, 6)).toEqual([0, 2]);
  });

  test("a bar has its month, and the day when two start in the same one", () => {
    const starts = ["2031-01-01", "2031-01-31", "2031-02-28"];
    expect(barLabels(starts)).toEqual([
      { start: "2031-01-01", day: true },
      { start: "2031-01-31", day: true },
      { start: "2031-02-28", day: false },
    ]);
    // A year apart is another month.
    expect(barLabels(["2030-02-21", "2031-02-21"]).some((b) => b.day)).toBe(
      false,
    );
  });

  test("the amounts are short only when a full one doesn't fit", () => {
    // Every character is half as wide as it is high.
    const wide = (text: string, size: number) => (text.length * size) / 2;
    const form = (texts: string[], room: number, size = 13) =>
      amountForm(texts, room, size, wide);
    expect(form(["+€400", "+€1,000"], 46)).toEqual({ size: 13, short: false });
    // A little smaller first.
    expect(form(["+€400", "+€1,000"], 43)).toEqual({ size: 12, short: false });
    expect(form(["+€400", "+€1,000"], 41)).toEqual({ size: 12, short: true });
    expect(form(["+€400", "+€450"], 41)).toEqual({ size: 13, short: false });
    expect(form(["+€400", "+€12,000"], 60, 16)).toEqual({
      size: 13,
      short: false,
    });
    // Nothing is known before the first drawing.
    expect(form(["+€1,000"], 0)).toEqual({ size: 13, short: false });
  });

  describe("a year with the dates", () => {
    const span = (start: string, end: string) => ({ start, end });

    test("never, not even over New Year", () => {
      const periods = [
        span("2031-10-24", "2031-11-24"),
        span("2031-11-25", "2031-12-17"),
        span("2031-12-18", "2032-01-24"),
      ];
      expect(periods.map((_, i) => yearNeeded(periods, i))).toEqual([
        null,
        null,
        null,
      ]);
    });

    test("only on the older one of two with the same months", () => {
      const periods = PERIODS.map((p) => span(p.start, p.end));
      const years = periods.map((_, i) => yearNeeded(periods, i));
      expect(years).toEqual(["2030", ...Array(LAST).fill(null)]);
    });

    test("over New Year the one it ends in, on the older one", () => {
      const periods = [
        span("2030-12-18", "2031-01-24"),
        span("2031-01-25", "2031-02-24"),
        span("2031-12-19", "2032-01-23"),
      ];
      expect(yearNeeded(periods, 0)).toBe("2031");
      expect(yearNeeded(periods, 2)).toBeNull();
    });

    test("the same start month alone is no reason", () => {
      const periods = [
        span("2031-01-01", "2031-01-30"),
        span("2031-01-31", "2031-02-27"),
      ];
      expect(yearNeeded(periods, 0)).toBeNull();
    });
  });

  test("how many pay periods ago", () => {
    expect(periodsAgo(months, LAST)).toBe(0);
    expect(periodsAgo(months, LAST - 1)).toBe(1);
    expect(periodsAgo(months, 5)).toBe(7);
  });
});
