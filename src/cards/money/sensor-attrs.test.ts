/* Unit tests for the sensor attribute readers. */
import { describe, expect, test } from "bun:test";

import { cents, isDay, list, numOr, obj, str } from "./sensor-attrs";

describe("sensor-attrs", () => {
  test("obj: plain objects only", () => {
    expect(obj({ a: 1 })).toEqual({ a: 1 });
    expect(obj([1])).toBeNull();
    expect(obj(null)).toBeNull();
    expect(obj("x")).toBeNull();
  });

  test("str: strings only", () => {
    expect(str("a")).toBe("a");
    expect(str(1)).toBe("");
  });

  test("numOr: numbers and numeric strings; missing gives the fallback", () => {
    expect(numOr("12.5", 0)).toBe(12.5);
    expect(numOr(0, 9)).toBe(0);
    expect(numOr(null, 9)).toBe(9);
    expect(numOr("", null)).toBeNull();
    expect(numOr("abc", null)).toBeNull();
  });

  test("isDay, cents, list", () => {
    expect(isDay("2026-12-21T10:00")).toBe(true);
    expect(isDay("21-12-2026")).toBe(false);
    expect(cents(1.005 + 2.004)).toBe(3.01);
    expect(
      list([1, "x", 2], (v) => (typeof v === "number" ? v * 2 : null)),
    ).toEqual([2, 4]);
    expect(list(undefined, () => 1)).toEqual([]);
  });
});
