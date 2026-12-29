/* Unit tests for the wheel geometry — pure hue/sat/kelvin → disc coordinates.
 * The wheel is a donut: colour on an outer ring, warm on a centre track. */
import { describe, expect, test } from "bun:test";

import {
  STRIP_LO,
  STRIP_HI,
  RING_IN,
  RING_OUT,
  colourXY,
  warmFrac,
  hueToKelvin,
  sameColour,
  colourNameKey,
} from "./wheel-math";

describe("colourXY (ring band)", () => {
  test("zero saturation sits on the inner ring edge (not the centre)", () => {
    expect(colourXY(0, 0).x).toBeCloseTo(50);
    expect(colourXY(0, 0).y).toBeCloseTo(50 - RING_IN); // hue 0° is up
    expect(colourXY(90, 0).x).toBeCloseTo(50 + RING_IN); // hue 90° is right
    expect(colourXY(90, 0).y).toBeCloseTo(50);
  });

  test("full saturation lands on the outer rim", () => {
    expect(colourXY(0, 100).y).toBeCloseTo(50 - RING_OUT);
    expect(colourXY(90, 100).x).toBeCloseTo(50 + RING_OUT);
    expect(colourXY(180, 100).y).toBeCloseTo(50 + RING_OUT); // bottom
    expect(colourXY(270, 100).x).toBeCloseTo(50 - RING_OUT); // left
  });
});

describe("warmFrac", () => {
  test("fraction spans the strip and clamps outside it", () => {
    expect(warmFrac(STRIP_LO)).toBeCloseTo(0);
    expect(warmFrac(STRIP_HI)).toBeCloseTo(1);
    expect(warmFrac((STRIP_LO + STRIP_HI) / 2)).toBeCloseTo(0.5);
    expect(warmFrac(STRIP_LO - 1000)).toBe(0);
    expect(warmFrac(STRIP_HI + 1000)).toBe(1);
  });
});

describe("hueToKelvin", () => {
  test("stays inside the strip and keeps warm < cool", () => {
    const warm = hueToKelvin(30, 60);
    const cool = hueToKelvin(210, 60);
    expect(warm).toBeGreaterThanOrEqual(STRIP_LO);
    expect(cool).toBeLessThanOrEqual(STRIP_HI);
    expect(warm).toBeLessThan(cool);
  });
});

describe("sameColour (auto-group predicate)", () => {
  test("near-identical colours group; clearly different hues don't", () => {
    expect(sameColour([210, 80], [211, 80])).toBe(true);
    expect(sameColour([210, 80], [30, 80])).toBe(false);
  });

  test("zero-saturation lamps are the same white regardless of hue", () => {
    // Lab-based: white is white — a hue that carries no chroma can't split them.
    expect(sameColour([0, 0], [180, 0])).toBe(true);
  });
});

describe("colourNameKey", () => {
  test("names whites by kelvin", () => {
    expect(colourNameKey({ k: 2200 })).toBe("c_candle");
    expect(colourNameKey({ k: 2700 })).toBe("c_warm_white");
    expect(colourNameKey({ k: 4000 })).toBe("c_neutral_white");
    expect(colourNameKey({ k: 6500 })).toBe("c_cool_white");
  });
  test("names colours by hue, wrapping red across 0°", () => {
    expect(colourNameKey({ h: 5, s: 90 })).toBe("c_red");
    expect(colourNameKey({ h: 350, s: 90 })).toBe("c_red");
    expect(colourNameKey({ h: 30, s: 90 })).toBe("c_orange");
    expect(colourNameKey({ h: 120, s: 90 })).toBe("c_green");
    expect(colourNameKey({ h: 220, s: 90 })).toBe("c_blue");
    expect(colourNameKey({ h: 280, s: 90 })).toBe("c_purple");
    expect(colourNameKey({ h: 320, s: 90 })).toBe("c_pink");
  });
  test("a washed-out colour is white", () => {
    expect(colourNameKey({ h: 120, s: 5 })).toBe("c_white");
  });
});
