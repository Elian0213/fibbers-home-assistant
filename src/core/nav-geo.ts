/* Where the focus pill sits between the tabs, as plain numbers. */

/** Geometry of a tab's content pill (relative to the .bar padding box). */
export interface Geo {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Fractional tab index for a pill left-x, so the pill can morph between tabs. */
export function fracIndex(geo: Geo[], x: number): number {
  if (x <= geo[0].x) return 0;
  for (let i = 1; i < geo.length; i++) {
    if (x <= geo[i].x) {
      const span = geo[i].x - geo[i - 1].x || 1;
      return i - 1 + (x - geo[i - 1].x) / span;
    }
  }
  return geo.length - 1;
}

export const nearest = (geo: Geo[], x: number): number =>
  Math.max(0, Math.min(geo.length - 1, Math.round(fracIndex(geo, x))));

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Pill geometry at a given left-x: interpolated between the two straddled
 *  tabs, or the end tab's size (translated) while rubber-banding past an edge. */
export function interp(geo: Geo[], x: number): Geo {
  const first = geo[0];
  const last = geo[geo.length - 1];
  if (x <= first.x) return { ...first, x };
  if (x >= last.x) return { ...last, x };
  const f = fracIndex(geo, x);
  const i0 = Math.floor(f);
  const i1 = Math.min(i0 + 1, geo.length - 1);
  const t = f - i0;
  return {
    x,
    y: lerp(geo[i0].y, geo[i1].y, t),
    w: lerp(geo[i0].w, geo[i1].w, t),
    h: lerp(geo[i0].h, geo[i1].h, t),
  };
}
