import { describe, expect, test } from "bun:test";

import {
  barTop,
  bridgeToday,
  spentFraction,
  weekBars,
  weekRange,
} from "./wallet-math";

describe("bridgeToday", () => {
  test("period start plus day - 1, across a month end", () => {
    expect(bridgeToday({ start: "2026-11-25", day: 1 })).toBe("2026-11-25");
    expect(bridgeToday({ start: "2026-11-25", day: 8 })).toBe("2026-12-02");
  });
});

describe("weekRange", () => {
  const week = { week_start: "2026-12-14", week_end: "2026-12-20" };
  test("Monday through today", () => {
    expect(weekRange(week, "2026-12-16")).toEqual({
      start: "2026-12-14",
      end: "2026-12-16",
    });
  });
  test("never past Sunday", () => {
    expect(weekRange(week, "2026-12-22").end).toBe("2026-12-20");
  });
});

describe("weekBars", () => {
  const period = { start: "2026-12-16", next_payday: "2027-01-15" };
  const rows = [
    { key: { day: "2026-12-14" }, total: 12, count: 1 },
    { key: { day: "2026-12-16" }, total: 30, count: 2 },
    { key: { day: "2026-12-17" }, total: -5, count: 1 },
  ];
  const bars = weekBars(rows, "2026-12-14", "2026-12-17", period);

  test("seven days from Monday with the day totals", () => {
    expect(bars.map((b) => b.date)).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    expect(bars.map((b) => b.total)).toEqual([12, 0, 30, 0, 0, 0, 0]);
  });

  test("today, future and days before the period", () => {
    expect(bars.map((b) => b.today)).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
    expect(bars.filter((b) => b.future)).toHaveLength(3);
    expect(bars.filter((b) => b.outside).map((b) => b.date)).toEqual([
      "2026-12-14",
      "2026-12-15",
    ]);
  });

  test("days from the next payday on are outside too", () => {
    const end = weekBars([], "2027-01-11", "2027-01-12", period);
    expect(end.filter((b) => b.outside).map((b) => b.date)).toEqual([
      "2027-01-15",
      "2027-01-16",
      "2027-01-17",
    ]);
  });
});

describe("barTop / spentFraction", () => {
  test("scale covers the budget line and the tallest bar", () => {
    const bars = weekBars(
      [{ key: { day: "2026-12-14" }, total: 80, count: 1 }],
      "2026-12-14",
      "2026-12-14",
      { start: "2026-12-01", next_payday: "2027-01-01" },
    );
    expect(barTop(bars, 40)).toBe(80);
    expect(barTop(bars, 100)).toBe(100);
    expect(barTop([], 0)).toBe(1);
  });

  test("fraction is clamped, and spending without a budget is full", () => {
    expect(spentFraction(10, 40)).toBe(0.25);
    expect(spentFraction(60, 40)).toBe(1);
    expect(spentFraction(-5, 40)).toBe(0);
    expect(spentFraction(5, 0)).toBe(1);
    expect(spentFraction(0, 0)).toBe(0);
  });
});
