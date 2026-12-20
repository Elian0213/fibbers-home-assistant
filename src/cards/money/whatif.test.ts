import { describe, expect, test } from "bun:test";

import { whatIfChoices } from "./whatif";

describe("whatIfChoices", () => {
  test("budget, steps, pace and average, rounded and sorted", () => {
    expect(
      whatIfChoices({
        daily_budget_at_start: 50.4,
        pace_per_day: 38.6,
        avg_per_day_6p: 72.2,
      }),
    ).toEqual([
      { value: 30, kind: "step" },
      { value: 39, kind: "pace" },
      { value: 45, kind: "step" },
      { value: 50, kind: "budget" },
      { value: 60, kind: "step" },
      { value: 72, kind: "average" },
    ]);
  });

  test("dedupes, the budget winning over a step", () => {
    const c = whatIfChoices({
      daily_budget_at_start: 45.2,
      pace_per_day: 59.6,
      avg_per_day_6p: 45,
    });
    expect(c.map((x) => x.value)).toEqual([30, 45, 60]);
    expect(c[1].kind).toBe("budget");
    expect(c[2].kind).toBe("step");
  });

  test("skips nulls and non-positive values", () => {
    expect(
      whatIfChoices({
        daily_budget_at_start: null,
        pace_per_day: -4,
        avg_per_day_6p: 0.2,
      }).map((x) => x.kind),
    ).toEqual(["step", "step", "step"]);
    expect(whatIfChoices(null)).toEqual([]);
  });
});
