import { describe, expect, test } from "bun:test";

import { fracIndex, interp, nearest, type Geo } from "./nav-geo";

const geo: Geo[] = [
  { x: 10, y: 4, w: 60, h: 40 },
  { x: 110, y: 4, w: 80, h: 40 },
  { x: 210, y: 8, w: 60, h: 44 },
];

describe("fracIndex", () => {
  test("is the tab index on a tab", () => {
    expect(fracIndex(geo, 10)).toBe(0);
    expect(fracIndex(geo, 110)).toBe(1);
    expect(fracIndex(geo, 210)).toBe(2);
  });
  test("is a fraction between two tabs", () => {
    expect(fracIndex(geo, 60)).toBe(0.5);
    expect(fracIndex(geo, 135)).toBe(1.25);
  });
  test("stops at the first and the last tab", () => {
    expect(fracIndex(geo, -50)).toBe(0);
    expect(fracIndex(geo, 400)).toBe(2);
  });
  test("two tabs at the same x don't divide by zero", () => {
    const same = [geo[0], geo[0]];
    expect(fracIndex(same, 10)).toBe(0);
  });
});

describe("nearest", () => {
  test("rounds to the closest tab", () => {
    expect(nearest(geo, 59)).toBe(0);
    expect(nearest(geo, 61)).toBe(1);
    expect(nearest(geo, 170)).toBe(2);
  });
  test("stays inside the tabs", () => {
    expect(nearest(geo, -500)).toBe(0);
    expect(nearest(geo, 500)).toBe(2);
  });
});

describe("interp", () => {
  test("blends the size of the two tabs it is between", () => {
    expect(interp(geo, 60)).toEqual({ x: 60, y: 4, w: 70, h: 40 });
    expect(interp(geo, 160)).toEqual({ x: 160, y: 6, w: 70, h: 42 });
  });
  test("keeps the end tab's size past an edge", () => {
    expect(interp(geo, -20)).toEqual({ x: -20, y: 4, w: 60, h: 40 });
    expect(interp(geo, 260)).toEqual({ x: 260, y: 8, w: 60, h: 44 });
  });
});
