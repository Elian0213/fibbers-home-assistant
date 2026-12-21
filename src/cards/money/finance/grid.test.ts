import { describe, expect, test } from "bun:test";

import { choiceProblem, gridOptions, sensorProblem, stateHeight } from "./grid";

describe("grid", () => {
  test("the width is the card's, the height its content's", () => {
    expect(gridOptions({ columns: 4 })).toEqual({ columns: 4, rows: "auto" });
    expect(gridOptions({ columns: 12, rows: 5, min_columns: 6 })).toEqual({
      columns: 12,
      min_columns: 6,
      rows: "auto",
    });
  });

  test("states keep the card's final height", () => {
    expect(stateHeight({ columns: 12, rows: 4 })).toBe(4 * 64 - 32);
    expect(stateHeight({ columns: 4 })).toBe(2 * 64 - 32);
  });
});

describe("config checks", () => {
  test("entity must be a sensor when given", () => {
    expect(sensorProblem(undefined)).toBeNull();
    expect(sensorProblem("sensor.household_day_budget")).toBeNull();
    expect(sensorProblem("light.kitchen")).toContain("sensor");
    expect(sensorProblem(42)).toContain("sensor");
  });

  test("a choice must be one of the options when given", () => {
    expect(choiceProblem("variant", undefined, ["a", "b"])).toBeNull();
    expect(choiceProblem("variant", "a", ["a", "b"])).toBeNull();
    expect(choiceProblem("variant", "c", ["a", "b"])).toBe(
      "variant must be one of a, b",
    );
  });
});
