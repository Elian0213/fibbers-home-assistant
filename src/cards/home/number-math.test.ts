import { describe, expect, test } from "bun:test";

import type { HassEntity } from "@/types/home-assistant";

import { boundsOf, next, withUnit } from "./number-math";

const hl = { locale: { language: "en" } };
const entity = (entity_id: string, attributes: Record<string, unknown>) =>
  ({ entity_id, state: "20", attributes }) as unknown as HassEntity;

describe("a number", () => {
  test("goes from its own lowest to its own highest", () => {
    const st = entity("input_number.sunrise", { min: 5, max: 60, step: 5 });
    expect(boundsOf(st)).toEqual({ min: 5, max: 60, step: 5 });
    expect(boundsOf(st, 10).step).toBe(10);
  });

  test("without limits it's a percentage, and a wrong step is 1", () => {
    expect(boundsOf(undefined)).toEqual({ min: 0, max: 100, step: 1 });
    expect(boundsOf(entity("number.a", { step: 0 })).step).toBe(1);
  });

  test("a thermostat has its own limits", () => {
    const st = entity("climate.living", { min_temp: 7, max_temp: 30 });
    expect(boundsOf(st)).toEqual({ min: 7, max: 30, step: 0.5 });
  });

  test("a thermostat in Fahrenheit goes in whole degrees", () => {
    const st = entity("climate.living", {
      min_temp: 44.6,
      max_temp: 95,
      target_temp_step: 1,
    });
    expect(next(68, 1, boundsOf(st))).toBe(69);
  });

  test("the next one is on the grid and stays within the limits", () => {
    const range = { min: 7, max: 30, step: 0.5 };
    expect(next(20.3, 1, range)).toBe(21);
    expect(next(30, 1, range)).toBe(30);
    expect(next(7, -1, range)).toBe(7);
  });

  test("reads as a person writes it", () => {
    expect(withUnit(hl, 20, "min", 0)).toBe("20 min");
    expect(withUnit(hl, 20.5, "°C")).toBe("20.5°");
    expect(withUnit(hl, 45, "%")).toBe("45%");
    expect(withUnit(hl, 2, "")).toBe("2");
    expect(withUnit({ locale: { language: "nl" } }, 20.5, "°C")).toBe("20,5°");
  });
});
