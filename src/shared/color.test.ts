/* Unit tests for the colour conversions. rgbToKelvin is McCamy's approximation —
 * assertions pin relative warmth ordering and a sane white point, not exact CCTs. */
import { describe, expect, test } from "bun:test";

import {
  contrast,
  deltaE76,
  hsToRgb,
  inkOn,
  readableFill,
  luminance,
  rgbToKelvin,
  rgbToLab,
} from "./color";

describe("hsToRgb", () => {
  test("full-saturation primaries land exactly", () => {
    expect(hsToRgb(0, 100)).toEqual([255, 0, 0]);
    expect(hsToRgb(120, 100)).toEqual([0, 255, 0]);
    expect(hsToRgb(240, 100)).toEqual([0, 0, 255]);
  });

  test("zero saturation is white regardless of hue", () => {
    expect(hsToRgb(0, 0)).toEqual([255, 255, 255]);
    expect(hsToRgb(217, 0)).toEqual([255, 255, 255]);
  });

  test("secondaries mix the neighbouring primaries", () => {
    const [r, g, b] = hsToRgb(60, 100); // yellow
    expect(r).toBeCloseTo(255);
    expect(g).toBeCloseTo(255);
    expect(b).toBeCloseTo(0);
  });

  test("every component stays within 0-255", () => {
    for (const h of [0, 37, 90, 150, 210, 275, 330, 359]) {
      for (const s of [0, 25, 63, 100]) {
        for (const c of hsToRgb(h, s)) {
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThanOrEqual(255);
        }
      }
    }
  });

  test("partial saturation lifts the floor toward white", () => {
    const [r, g, b] = hsToRgb(0, 60); // 60%-sat red: full red, 40% floor elsewhere
    expect(r).toBeCloseTo(255);
    expect(g).toBeCloseTo(102);
    expect(b).toBeCloseTo(102);
  });
});

describe("rgbToKelvin", () => {
  test("warm colours read lower kelvin than cool bluish ones", () => {
    const warm = rgbToKelvin(hsToRgb(30, 60)); // soft orange
    const cool = rgbToKelvin(hsToRgb(210, 60)); // soft blue
    expect(warm).toBeLessThan(cool);
  });

  test("pure white lands near daylight (roughly 5000-7000K)", () => {
    const k = rgbToKelvin([255, 255, 255]);
    expect(k).toBeGreaterThan(5000);
    expect(k).toBeLessThan(7000);
  });

  test("warmth ordering is monotone across a warm→cool sweep", () => {
    const sweep = [30, 60, 180, 210].map((h) => rgbToKelvin(hsToRgb(h, 50)));
    for (let i = 1; i < sweep.length; i++) {
      expect(sweep[i - 1]).toBeLessThan(sweep[i]);
    }
  });
});

describe("rgbToLab / deltaE76", () => {
  test("black is L≈0, white is L≈100 with ~neutral a/b", () => {
    const black = rgbToLab([0, 0, 0]);
    const white = rgbToLab([255, 255, 255]);
    expect(black[0]).toBeCloseTo(0, 1);
    expect(white[0]).toBeCloseTo(100, 0);
    expect(Math.abs(white[1])).toBeLessThan(1);
    expect(Math.abs(white[2])).toBeLessThan(1);
  });

  test("identical colours have ΔE 0; black↔white is a large distance", () => {
    const red = rgbToLab([200, 40, 40]);
    expect(deltaE76(red, red)).toBe(0);
    expect(
      deltaE76(rgbToLab([0, 0, 0]), rgbToLab([255, 255, 255])),
    ).toBeCloseTo(100, 0);
  });

  test("a near-identical colour stays under a few ΔE; a different hue is far", () => {
    const base = rgbToLab([120, 60, 200]);
    const nudged = rgbToLab([123, 62, 202]); // sensor-rounding scale
    const other = rgbToLab([60, 200, 90]); // clearly different colour
    expect(deltaE76(base, nudged)).toBeLessThan(4);
    expect(deltaE76(base, other)).toBeGreaterThan(20);
  });
});

describe("inkOn", () => {
  test("picks dark text on light colours and white on dark ones", () => {
    expect(inkOn([255, 230, 194])).toBe("#111516");
    expect(inkOn([20, 40, 160])).toBe("#ffffff");
  });
});

describe("readableFill", () => {
  test("every hue and white ends up at 4.5:1 or better", () => {
    const samples: [number, number, number][] = [
      [255, 230, 194],
      [220, 232, 255],
    ];
    for (let h = 0; h < 360; h += 5) samples.push(hsToRgb(h, 90));
    samples.forEach((rgb) => {
      const { fill, ink } = readableFill(rgb);
      const inkL = ink === "#ffffff" ? 1 : luminance([17, 21, 22]);
      expect(contrast(luminance(fill), inkL)).toBeGreaterThanOrEqual(4.5);
    });
  });
  test("leaves a colour alone when it already reads", () => {
    expect(readableFill([255, 230, 194]).fill).toEqual([255, 230, 194]);
  });
});
