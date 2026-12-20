/* Unit tests for the savings sensor model and the history bars. */
import { describe, expect, test } from "bun:test";

import { historyBars, readSavings } from "./savings-model";

const MONTHS = [
  { month: "2026-10", in: 600, out: 0, net: 600, balance: 9000 },
  { month: "2026-11", in: 200, out: 400, net: -200, balance: 8800 },
  { month: "2026-12", in: 1000, out: "0", balance: 9800 },
  { nope: true },
];

describe("readSavings", () => {
  test("reads the balance, the goal and the months", () => {
    const s = readSavings("9800", {
      goal: 20000,
      goal_date: "2027-05-25",
      progress_pct: 49,
      needed_per_payday: 2040,
      paydays_left: 5,
      projected_at_goal_date: 18000,
      shortfall: 2000,
      months: MONTHS,
    })!;
    expect(s.balance).toBe(9800);
    expect(s.goal).toBe(20000);
    expect(s.shortfall).toBe(2000);
    expect(s.months.map((m) => m.net)).toEqual([600, -200, 1000]);
  });

  test("no balance → null; no goal → progress 0, nulls", () => {
    expect(readSavings("unknown", {})).toBeNull();
    const s = readSavings("500", { shortfall: -10 })!;
    expect(s.goal).toBeNull();
    expect(s.progressPct).toBe(0);
    expect(s.projected).toBeNull();
    expect(s.shortfall).toBe(0);
  });
});

describe("historyBars", () => {
  const { months } = readSavings("0", { months: MONTHS })!;

  test("net: bars from a zero line, negative months below it", () => {
    const { bars, zero } = historyBars(months, "net", 300, 120);
    expect(zero).toBe(100); // 1000 up, 200 down
    expect(bars.map((b) => b.tone)).toEqual(["in", "down", "in"]);
    const down = bars[1];
    expect(down.y).toBe(100);
    expect(down.h).toBe(20);
    expect(bars[2].y).toBe(0);
  });

  test("flow: in above, out below, one slot per month", () => {
    const { bars, zero } = historyBars(months, "flow", 300, 140);
    expect(zero).toBe(100); // 1000 in, 400 out
    expect(bars.map((b) => b.tone)).toEqual(["in", "in", "out", "in"]);
    expect(bars[0].x).toBe(20);
    expect(bars[0].w).toBe(60);
  });

  test("no months, or only zeros, give no bars", () => {
    expect(historyBars([], "net", 300, 120).bars).toEqual([]);
  });
});
