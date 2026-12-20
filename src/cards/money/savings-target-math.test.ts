import { describe, expect, test } from "bun:test";

import {
  goalChart,
  linePath,
  paydays,
  pickWhatIf,
  whatIfFor,
} from "./savings-target-math";
import type { WhatIfChoice } from "./whatif";

const choices: WhatIfChoice[] = [
  { value: 30, kind: "step" },
  { value: 42, kind: "budget" },
  { value: 45, kind: "step" },
  { value: 51, kind: "pace" },
];

describe("pickWhatIf", () => {
  test("keeps a pick that is still offered", () => {
    expect(pickWhatIf(choices, 45)).toBe(45);
  });
  test("falls back to the daily budget, then the middle choice", () => {
    expect(pickWhatIf(choices, 99)).toBe(42);
    expect(pickWhatIf(choices, undefined)).toBe(42);
    const steps = choices.filter((c) => c.kind === "step");
    expect(pickWhatIf(steps, undefined)).toBe(45);
  });
  test("null without choices", () => {
    expect(pickWhatIf([], 30)).toBeNull();
  });
});

describe("whatIfFor", () => {
  const results = [
    { per_day: 30, projected: 900, difference: -100 },
    { per_day: 42.4, projected: 700, difference: -300 },
  ];
  test("matches on the rounded amount", () => {
    expect(whatIfFor(results, 42)?.projected).toBe(700);
    expect(whatIfFor(results, 45)).toBeUndefined();
    expect(whatIfFor(results, null)).toBeUndefined();
  });
});

describe("paydays", () => {
  test("monthly from the next one, clamped to short months, up to the date", () => {
    expect(paydays("2027-01-31", 4, "2027-04-30")).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
    expect(paydays("2027-01-25", 6, "2027-03-01")).toEqual([
      "2027-01-25",
      "2027-02-25",
    ]);
  });
});

describe("goalChart", () => {
  const goal = {
    balance: 1000,
    goal: 2000,
    goal_date: "2027-03-01",
    needed_per_payday: 500,
    paydays_left: 2,
    projected_at_current_pace: 1600,
  };

  test("a staircase up to the goal and a straight pace line", () => {
    const c = goalChart(goal, "2027-01-25", "2026-12-31")!;
    expect(c.days).toBe(60);
    expect(c.needed).toEqual([
      { x: 0, y: 1000 },
      { x: 25, y: 1000 },
      { x: 25, y: 1500 },
      { x: 56, y: 1500 },
      { x: 56, y: 2000 },
      { x: 60, y: 2000 },
    ]);
    expect(c.pace).toEqual([
      { x: 0, y: 1000 },
      { x: 60, y: 1600 },
    ]);
    expect([c.min, c.max]).toEqual([1000, 2000]);
  });

  test("null once the goal date has passed", () => {
    expect(goalChart(goal, "2027-01-25", "2027-03-01")).toBeNull();
  });

  test("linePath maps days to x and euros to y (up is more)", () => {
    const c = goalChart(goal, "2027-01-25", "2026-12-31")!;
    expect(linePath(c.pace, c, 300, 100)).toBe("M0 100 L300 40");
  });
});
