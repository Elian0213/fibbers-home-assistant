import { describe, expect, test } from "bun:test";

import type { SpendingTableResult } from "../bank-api";
import {
  categoriesIn,
  categoryMonths,
  flagAt,
  fromUsual,
  hasShares,
  monthIndex,
  phoneStart,
  readMonths,
  spendingRequest,
  standouts,
} from "./spending";

const line = (
  values: number[],
  flags: SpendingTableResult["total"]["flags"],
) => ({
  values,
  flags,
  total: 0,
  total_with_partial: 0,
  average: 100,
});

const TABLE: SpendingTableResult = {
  basis: "month",
  columns: [
    { key: "2031-01", start: "2031-01-01", end: "2031-01-31", partial: false },
    { key: "2031-02", start: "2031-02-01", end: "2031-02-28", partial: false },
    { key: "2031-03", start: "2031-03-01", end: "2031-03-03", partial: true },
  ],
  rows: [
    {
      category: "groceries",
      label: "Groceries",
      icon: "x",
      ...line([300, 420, 40], ["normal", "above", null]),
    },
    {
      category: "transport",
      label: "Transport",
      icon: "x",
      ...line([90, 20, 0], ["normal", "below", null]),
    },
    {
      category: "hobbies",
      label: "Hobbies",
      icon: "x",
      ...line([0, 60, 5], ["below", "normal", null]),
    },
  ],
  total: line([390, 500, 45], ["normal", "above", null]),
  savings: {
    ...line([200, -50, 0], ["normal", "below", null]),
    in: [200, 0, 0],
    out: [0, 50, 0],
  },
  threshold: { pct: 25, min: 10 },
};

describe("spending", () => {
  test("asks for months or periods", () => {
    expect(spendingRequest()).toEqual({ months: 13 });
    expect(spendingRequest("period", 6)).toEqual({ periods: 6 });
  });

  test("reads each column's spent and saved with their flags", () => {
    const m = readMonths(TABLE);
    expect(m.map((x) => x.key)).toEqual(["2031-01", "2031-02", "2031-03"]);
    expect(m[1]).toMatchObject({
      spent: 500,
      spentFlag: "above",
      saved: -50,
      savedFlag: "below",
    });
    expect(m[2].partial).toBe(true);
  });

  test("what came in, when the bridge reports it", () => {
    expect(readMonths(TABLE)[0]).toMatchObject({
      cameIn: null,
      cameInFlag: null,
    });
    const income = line([3000, 3900, 1500], ["normal", "above", null]);
    expect(readMonths({ ...TABLE, income })[1]).toMatchObject({
      cameIn: 3900,
      cameInFlag: "above",
    });
  });

  test("the sum of what was left, per month", () => {
    const lines = {
      income: [900, 800, 0],
      reimbursed: [0, 25, 0],
      spent: [-390, -500, -45],
      savings: [-200, 50, 0],
      other_pots: [0, -10, 0],
    };
    const months = readMonths({
      ...TABLE,
      left: { values: [310, 365, -45], lines },
    });
    expect(months[1].leftSum).toEqual({
      income: 800,
      reimbursed: 25,
      spent: -500,
      savings: 50,
      other_pots: -10,
    });
    const older = readMonths({ ...TABLE, left: { values: [310, 365, -45] } });
    expect(older[1]).toMatchObject({ left: 365, leftSum: null });
  });

  test("shows the selected month, else the last complete one", () => {
    const m = readMonths(TABLE);
    expect(monthIndex(m, "2031-01")).toBe(0);
    expect(monthIndex(m, "2030-05")).toBe(1);
    expect(monthIndex(m)).toBe(1);
    expect(monthIndex(m.slice(2))).toBe(0);
  });

  test("a phone shows the last six months, or six from an older one", () => {
    expect(phoneStart(13, 12)).toBe(7);
    expect(phoneStart(13, 7)).toBe(7);
    expect(phoneStart(13, 3)).toBe(3);
    expect(phoneStart(4, 2)).toBe(0);
  });

  test("spent, saved and left share the bar while none is below zero", () => {
    const [month] = readMonths(TABLE);
    const shares = (over: object) => hasShares({ ...month, ...over });
    expect(shares({ cameIn: 900, saved: 200, left: 310 })).toBe(true);
    expect(shares({ cameIn: 500, saved: 200, left: -90 })).toBe(false);
    expect(shares({ cameIn: 900, saved: -50, left: 560 })).toBe(false);
    expect(shares({ cameIn: 0, saved: 0, left: 0 })).toBe(false);
    expect(shares({ cameIn: null, left: null })).toBe(false);
    const fromPots = { cameIn: 900, saved: 200, left: 410 };
    expect(shares({ ...fromPots, leftSum: { other_pots: 100 } })).toBe(false);
    expect(shares({ ...fromPots, leftSum: { other_pots: -100 } })).toBe(true);
  });

  test("the difference with usual is that of the whole euros shown", () => {
    expect(fromUsual(263.85, 179.4)).toBe(85);
    expect(fromUsual(44.9, 70.99)).toBe(-26);
  });

  test("a verdict the whole euros on the screen don't show is no verdict", () => {
    const flags = (value: number, flag: "above" | "below" | null) =>
      flagAt({ ...line([value], [flag]), average: 100.4 }, 0);
    expect(flags(140, "above")).toBe("above");
    expect(flags(100.6, "above")).toBe("above");
    expect(flags(100.49, "above")).toBe("normal");
    expect(flags(120, "below")).toBe("normal");
    expect(flags(60, "below")).toBe("below");
    expect(flags(60, null)).toBeNull();
  });

  test("categories of a month, largest first, without the empty ones", () => {
    expect(categoriesIn(TABLE, 0).map((c) => c.key)).toEqual([
      "groceries",
      "transport",
    ]);
    expect(categoriesIn(TABLE, 1)[0]).toMatchObject({
      key: "groceries",
      value: 420,
      flag: "above",
      average: 100,
    });
  });

  test("stand-outs are the flagged ones, above usual first", () => {
    expect(standouts(TABLE, 1).map((c) => c.key)).toEqual([
      "groceries",
      "transport",
    ]);
    expect(standouts(TABLE, 2)).toEqual([]);
  });

  test("one category in every column", () => {
    expect(categoryMonths(TABLE, "hobbies").map((c) => c.value)).toEqual([
      0, 60, 5,
    ]);
    expect(categoryMonths(TABLE, "nope")).toEqual([]);
  });
});
