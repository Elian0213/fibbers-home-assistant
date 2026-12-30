/* Where a color is on the wheel, in percent of it, and what it is called. A color is on the ring:
 * its angle is the hue, how far out it is how strong. */
import { hsToRgb, rgbToKelvin, rgbToLab, deltaE76 } from "@shared/color";
import { clamp } from "@shared/util";

// A fixed display range for the warm track so every lamp's dot sits on one scale.
export const STRIP_LO = 2000;
export const STRIP_HI = 6535;
// Colour ring band (disc-% radius): saturation 0 sits at the inner edge (near the
// white centre), saturation 100 at the outer rim.
export const RING_IN = 28;
export const RING_OUT = 47;
// Auto-group tolerances: two colour lamps within GROUP_DE (ΔE76 in Lab) read as the
// same colour; two warm lamps within GROUP_K kelvin. A few JND, so sensor rounding
// doesn't split identical lamps but distinct colours stay apart. (Tunable.)
const GROUP_DE = 6;
export const GROUP_K = 180;

/** Do two hue/sat colours read as the same? (ΔE76 in Lab within GROUP_DE.) */
export function sameColour(a: [number, number], b: [number, number]): boolean {
  return (
    deltaE76(rgbToLab(hsToRgb(a[0], a[1])), rgbToLab(hsToRgb(b[0], b[1]))) <=
    GROUP_DE
  );
}

/** Marker centre (0–100% of the disc) for a colour on the ring by hue°/sat%. */
export function colourXY(h: number, s: number): { x: number; y: number } {
  const rad = (h * Math.PI) / 180;
  const radius = RING_IN + (clamp(s, 0, 100) / 100) * (RING_OUT - RING_IN);
  return {
    x: 50 + radius * Math.sin(rad),
    y: 50 - radius * Math.cos(rad),
  };
}

/** Kelvin → 0–1 fraction along the warm track. */
export function warmFrac(k: number): number {
  return clamp((k - STRIP_LO) / (STRIP_HI - STRIP_LO), 0, 1);
}

/**
 * A colour target's nearest colour temperature — so a warm lamp in a mixed group
 * tracks a colour drag's warmth (McCamy via shared/color), clamped to the strip.
 */
export function hueToKelvin(hue: number, sat: number): number {
  return clamp(Math.round(rgbToKelvin(hsToRgb(hue, sat))), STRIP_LO, STRIP_HI);
}

/**
 * The i18n key (`light_detail.c_*`) naming a lamp colour: a white by kelvin, else a
 * hue bucket; a barely saturated colour reads as white.
 */
export function colourNameKey(
  c: { k: number } | { h: number; s: number },
): string {
  if ("k" in c) {
    if (c.k < 2500) return "c_candle";
    if (c.k < 3200) return "c_warm_white";
    if (c.k < 4800) return "c_neutral_white";
    return "c_cool_white";
  }
  if (c.s < 15) return "c_white";
  const h = ((c.h % 360) + 360) % 360;
  const buckets: [number, string][] = [
    [15, "c_red"],
    [45, "c_orange"],
    [70, "c_yellow"],
    [160, "c_green"],
    [200, "c_cyan"],
    [255, "c_blue"],
    [290, "c_purple"],
    [345, "c_pink"],
    [360, "c_red"],
  ];
  return buckets.find(([end]) => h < end)![1];
}
