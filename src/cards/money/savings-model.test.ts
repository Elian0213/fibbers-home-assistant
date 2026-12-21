/* Unit tests for the savings sensor model and the history bars. */
import { describe, expect, test } from "bun:test";

import {
  compactEuro,
  defaultMonth,
  explainSavings,
  historyBars,
  readSavings,
  tipAnchor,
} from "./savings-model";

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

  test("flow: in and out side by side, both up from the bottom", () => {
    const { bars, zero, labels } = historyBars(months, "flow", 300, 140);
    expect(zero).toBe(140); // 1000 in is the tallest
    expect(bars.map((b) => b.tone)).toEqual(["in", "in", "out", "in"]);
    const [, inn, out] = bars;
    expect(out.x).toBeGreaterThan(inn.x + inn.w);
    expect(out.y + out.h).toBe(140);
    expect(out.h).toBeCloseTo(56); // 400 of 1000
    // An in and an out label per month; months without withdrawals get a muted 0.
    expect(labels.map((l) => Math.abs(l.value))).toEqual([
      600, 0, 200, 400, 1000, 0,
    ]);
    expect(labels.filter((l) => l.zero)).toHaveLength(2);
  });

  test("net labels: above a positive bar, below a negative one", () => {
    const pad = { top: 16, bottom: 16 };
    const { bars, labels, zero } = historyBars(months, "net", 300, 152, pad);
    expect(zero).toBe(16 + 100);
    expect(labels[0].y).toBe(bars[0].y - 4);
    expect(labels[1].y).toBe(zero + bars[1].h + 12);
    expect(labels[1].value).toBe(-200);
  });

  test("no months, or only zeros, give no bars", () => {
    expect(historyBars([], "net", 300, 120).bars).toEqual([]);
  });
});

describe("compactEuro", () => {
  test("thousands with one decimal, a real minus, a plain zero", () => {
    expect(compactEuro(3000)).toBe("3,0k");
    expect(compactEuro(12540)).toBe("12,5k");
    expect(compactEuro(580)).toBe("580");
    expect(compactEuro(-580)).toBe("−580");
    expect(compactEuro(0.3)).toBe("0");
    expect(compactEuro(-1500)).toBe("−1,5k");
  });
});

describe("defaultMonth / tipAnchor", () => {
  const { months } = readSavings("0", { months: MONTHS })!;
  test("the current month, else the last", () => {
    expect(defaultMonth(months, "2026-11-14")).toBe(1);
    expect(defaultMonth(months, "2027-02-01")).toBe(2);
  });
  test("left on the first two, right on the last two", () => {
    expect([0, 1, 2, 3, 4, 5].map((i) => tipAnchor(i, 6))).toEqual([
      "start",
      "start",
      "center",
      "center",
      "end",
      "end",
    ]);
    expect([0, 1, 2].map((i) => tipAnchor(i, 3))).toEqual([
      "start",
      "center",
      "end",
    ]);
  });
});

describe("explainSavings", () => {
  // Round example numbers: 1000 saved, 4 paydays, 3000 expected, goal 5000.
  const example = {
    goal: 5000,
    goal_date: "2030-06-30",
    needed_per_payday: 1000,
    paydays_left: 4,
    projected_at_goal_date: 3000,
    shortfall: 2000,
    months: [
      { month: "2026-11", in: 600, out: 0, balance: 600 },
      { month: "2026-12", in: 500, out: 100, balance: 1000 },
    ],
  };

  test("without the new attributes: the average from the projection", () => {
    const e = explainSavings(readSavings("1000", example)!, "2026-12-21")!;
    expect(e.avg).toBe(500);
    expect(e.saved + e.expectedExtra).toBe(3000);
    expect(e.projected).toBe(3000);
    expect(e.shortfall).toBe(2000);
    expect(e.needed).toBe(1000);
    expect(e.moreThanNow).toBe(500);
    expect(e.totalIn).toBe(1100);
    expect(e.totalOut).toBe(100);
    expect(e.since).toBe("2026-11");
    expect(e.withdrawnThisMonth).toBe(100);
  });

  test("prefers the bridge's attributes when it sends them", () => {
    const e = explainSavings(
      readSavings("1000", {
        ...example,
        avg_per_payday: 500.004,
        total_in: 1234,
        total_out: -567,
        withdrawn_this_month: 50,
      })!,
      "2026-12-21",
    )!;
    expect(e.totalIn).toBe(1234);
    expect(e.totalOut).toBe(567);
    expect(e.withdrawnThisMonth).toBe(50);
    expect(e.avg).toBe(500);
  });

  test("no goal → null; on track → nothing more needed", () => {
    expect(explainSavings(readSavings("100", {})!, "2026-12-21")).toBeNull();
    const e = explainSavings(
      readSavings("1000", { ...example, projected_at_goal_date: 6000 })!,
      "2026-12-21",
    )!;
    expect(e.shortfall).toBe(0);
    expect(e.avg).toBe(1250); // more than the 1000 needed
    expect(e.moreThanNow).toBe(0);
  });
});
