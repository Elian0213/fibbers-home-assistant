import { describe, expect, test } from "bun:test";

import type { SpendingTableResult } from "../bank-api";
import {
  categoriesIn,
  categoryMonths,
  monthIndex,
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

  test("shows the selected month, else the last complete one", () => {
    const m = readMonths(TABLE);
    expect(monthIndex(m, "2031-01")).toBe(0);
    expect(monthIndex(m, "2030-05")).toBe(1);
    expect(monthIndex(m)).toBe(1);
    expect(monthIndex(m.slice(2))).toBe(0);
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
