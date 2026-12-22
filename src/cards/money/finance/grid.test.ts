import { describe, expect, test } from "bun:test";

import { choiceProblem, sensorProblem } from "./grid";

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
