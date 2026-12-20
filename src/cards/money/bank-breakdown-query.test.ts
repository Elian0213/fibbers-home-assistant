import { describe, expect, test } from "bun:test";

import type { BankQueryResult, BankQueryRow } from "./bank-api";
import {
  applyPreset,
  buildQuery,
  cellOf,
  compareTotals,
  dimsOf,
  isUncategorised,
  parseRange,
  periodShares,
  pivot,
  previousQuery,
  previousRange,
  resolveConfig,
  shopOf,
  splitVerdict,
} from "./bank-breakdown-query";

const row = (
  key: BankQueryRow["key"],
  total: number,
  count = 1,
): BankQueryRow => ({ key, total, count });

describe("presets", () => {
  test("a preset fills the keys the config leaves out", () => {
    const c = resolveConfig({ type: "x", preset: "top_winkels", limit: 5 });
    expect(c.group_by).toEqual(["shop"]);
    expect(c.limit).toBe(5);
  });

  test("choosing another preset replaces the query keys, keeps the title", () => {
    const prev = {
      type: "x",
      preset: "boodschappen_per_winkel" as const,
      categories: ["boodschappen"],
      title: "Mijn kaart",
    };
    const next = applyPreset(prev, { ...prev, preset: "top_winkels" });
    expect(next.categories).toBeUndefined();
    expect(next.limit).toBe(12);
    expect(next.title).toBe("Mijn kaart");
  });

  test("an unchanged preset leaves the edit alone", () => {
    const prev = { type: "x", preset: "top_winkels" as const };
    const next = { ...prev, limit: 3 };
    expect(applyPreset(prev, next)).toBe(next);
  });
});

describe("query", () => {
  test("ranges from objects and shorthands", () => {
    expect(parseRange({ days: 7 })).toEqual({ days: 7 });
    expect(parseRange("months:13")).toEqual({ months: 13 });
    expect(parseRange("period:-1")).toEqual({ period: -1 });
    expect(parseRange("nonsense")).toEqual({ period: 0 });
    expect(parseRange(undefined)).toEqual({ period: 0 });
  });

  test("at most two valid dimensions, default category", () => {
    expect(dimsOf({ type: "x" })).toEqual(["category"]);
    expect(dimsOf({ type: "x", group_by: "shop" })).toEqual(["shop"]);
    expect(
      dimsOf({ type: "x", group_by: ["month", "bogus", "category"] as never }),
    ).toEqual(["month", "category"]);
  });

  test("date dimensions sort by key; empty filters are left out", () => {
    const q = buildQuery({
      type: "x",
      range: "days:7",
      group_by: ["day"],
      categories: [],
      search: "",
      limit: 5,
    });
    expect(q).toMatchObject({ order: "key", range: { days: 7 }, limit: 5 });
    expect(q.categories).toBeUndefined();
    expect(q.search).toBeUndefined();
  });

  test("the limit is not sent with two dimensions", () => {
    const q = buildQuery({
      type: "x",
      group_by: ["month", "category"],
      limit: 4,
    });
    expect(q.limit).toBeUndefined();
    expect(q.order).toBe("key");
  });
});

describe("previous range", () => {
  test("periods step back by one", () => {
    expect(previousRange({ period: 0 }, "2026-12-20")).toEqual({ period: -1 });
  });

  test("days and months: the same length just before", () => {
    expect(previousRange({ days: 7 }, "2026-12-20")).toEqual({
      start: "2026-12-07",
      end: "2026-12-13",
    });
    expect(previousRange({ months: 3 }, "2026-12-20")).toEqual({
      start: "2026-07-01",
      end: "2026-09-30",
    });
    expect(
      previousRange({ start: "2026-12-01", end: "2026-12-10" }, "2026-12-20"),
    ).toEqual({ start: "2026-11-21", end: "2026-11-30" });
  });

  test("the comparison query is per day with the same filters", () => {
    const q = previousQuery(
      resolveConfig({ type: "x", preset: "boodschappen_per_winkel" }),
      "2026-12-20",
    );
    expect(q).toMatchObject({
      range: { period: -1 },
      group_by: ["day"],
      categories: ["boodschappen"],
    });
  });
});

describe("compareTotals", () => {
  const result = (
    start: string,
    end: string,
    rows: BankQueryRow[],
  ): BankQueryResult => ({
    range: { start, end },
    total: rows.reduce((a, r) => a + r.total, 0),
    count: rows.length,
    rows,
  });

  test("a running period is compared day for day", () => {
    const cur = result("2026-12-18", "2027-01-24", [
      row({ day: "2026-12-18" }, 30),
      row({ day: "2026-12-20" }, 20),
    ]);
    const prev = result("2026-11-25", "2026-12-17", [
      row({ day: "2026-11-25" }, 10),
      row({ day: "2026-11-27" }, 15),
      row({ day: "2026-11-28" }, 99), // day 4: after the cut-off
    ]);
    expect(compareTotals(cur, prev, "2026-12-20")).toEqual({
      diff: 25,
      partial: true,
    });
  });

  test("a finished range is compared whole", () => {
    const cur = result("2026-12-01", "2026-12-07", [
      row({ day: "2026-12-01" }, 10),
    ]);
    const prev = result("2026-11-24", "2026-11-30", [
      row({ day: "2026-11-30" }, 40),
    ]);
    expect(compareTotals(cur, prev, "2026-12-20")).toEqual({
      diff: -30,
      partial: false,
    });
  });
});

describe("split", () => {
  const period = (categories: Record<string, number>) => ({
    start: "",
    end: "",
    days: 30,
    income: 0,
    fixed: 0,
    variable: 0,
    per_day: 0,
    savings_net: 0,
    categories,
  });

  test("shares over the finished periods, only the given categories", () => {
    const shares = periodShares(
      [
        period({ a: 30, b: 10, c: 500 }),
        period({ a: 30, b: 30 }),
        period({ a: 1000 }), // running: left out
      ],
      ["a", "b"],
    );
    expect(shares.a).toBeCloseTo(0.6);
    expect(shares.b).toBeCloseTo(0.4);
  });

  test("over only past a one-point margin", () => {
    expect(splitVerdict(30, 100, 0.25)).toBe("over");
    expect(splitVerdict(25.5, 100, 0.25)).toBe("within");
    expect(splitVerdict(10, 0, 0.25)).toBe("within");
  });
});

describe("rows", () => {
  test("uncategorised by key, or by an overig-only filter", () => {
    expect(isUncategorised(row({ category: "overig" }, 1), { type: "x" })).toBe(
      true,
    );
    expect(
      isUncategorised(row({ category: "uitjes" }, 1), {
        type: "x",
        categories: ["overig"],
      }),
    ).toBe(false);
    expect(
      isUncategorised(row({ shop: "Kiosk" }, 1), {
        type: "x",
        categories: ["overig"],
      }),
    ).toBe(true);
    expect(isUncategorised(row({ shop: "Kiosk" }, 1), { type: "x" })).toBe(
      false,
    );
  });

  test("the payee is the shop, else the store", () => {
    expect(shopOf(row({ shop: "Kiosk", store: "K" }, 1))).toBe("Kiosk");
    expect(shopOf(row({ store: "Versmarkt" }, 1))).toBe("Versmarkt");
    expect(shopOf(row({ day: "2026-12-20" }, 1))).toBeUndefined();
  });

  test("pivot: months as columns in order, categories by total", () => {
    const p = pivot(
      [
        row({ month: "2026-12", category: "a" }, 10),
        row({ month: "2026-11", category: "b" }, 50),
        row({ month: "2026-12", category: "b" }, 5),
        row({ month: "2026-11", category: "c" }, 1),
      ],
      ["month", "category"],
      2,
    );
    expect(p.colDim).toBe("month");
    expect(p.cols).toEqual(["2026-11", "2026-12"]);
    expect(p.rows).toEqual(["b", "a"]);
    expect(cellOf(p, "b", "2026-12")).toBe(5);
    expect(cellOf(p, "a", "2026-11")).toBe(0);
    expect(p.colTotals.get("2026-11")).toBe(51);
  });

  test("pivot puts the date dimension in columns whichever comes first", () => {
    const p = pivot(
      [row({ category: "a", week: "2026-12-14" }, 1)],
      ["category", "week"],
    );
    expect(p.colDim).toBe("week");
    expect(p.rowDim).toBe("category");
  });
});
