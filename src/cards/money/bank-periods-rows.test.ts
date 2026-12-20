import { describe, expect, test } from "bun:test";

import type { BankPeriodRow } from "./bank-api";
import { periodCount, periodLines } from "./bank-periods-rows";

const period = (start: string, perDay: number): BankPeriodRow => ({
  start,
  end: start,
  days: 30,
  income: 3000,
  fixed: 1000,
  variable: perDay * 30,
  per_day: perDay,
  savings_net: 500,
  categories: {},
});

describe("bank-periods-rows", () => {
  test("count is 1 … 13, default 6", () => {
    expect(periodCount(undefined)).toBe(6);
    expect(periodCount(0)).toBe(6);
    expect(periodCount(20)).toBe(13);
    expect(periodCount("3")).toBe(3);
  });

  test("newest first, the last one running, over the daily budget marked", () => {
    const lines = periodLines(
      [
        period("2026-10-23", 40),
        period("2026-11-25", 52),
        period("2026-12-18", 30),
      ],
      45,
    );
    expect(lines.map((l) => l.start)).toEqual([
      "2026-12-18",
      "2026-11-25",
      "2026-10-23",
    ]);
    expect(lines.map((l) => l.running)).toEqual([true, false, false]);
    expect(lines.map((l) => l.overBudget)).toEqual([false, true, false]);
  });

  test("no daily budget, nothing marked", () => {
    expect(periodLines([period("2026-12-18", 99)], null)[0].overBudget).toBe(
      false,
    );
  });
});
