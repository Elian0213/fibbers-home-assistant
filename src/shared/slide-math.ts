/* Shared pure math for a horizontal slide / paging gesture: axis lock, velocity,
 * and where a drag of the tabs ends. No DOM, no state, so it's unit-tested directly. */

/** Axis lock: 'x' only inside a 30° cone of horizontal, so a diagonal thumb scroll
 *  keeps scrolling the dashboard. null = still inside the slop, undecided. */
export const SLOP = 10; // px — matches Embla's dragThreshold
const TAN_LIMIT = 1.732; // tan(60°): |dx| must be ≥ 1.732·|dy|

/**
 * The locked axis for a drag delta: 'x' inside a 30° cone of horizontal, 'y'
 * otherwise, null while still within the slop radius.
 * @param dx — horizontal delta from the press
 * @param dy — vertical delta from the press
 */
export function lockAxis(dx: number, dy: number): "x" | "y" | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax * ax + ay * ay < SLOP * SLOP) return null;
  return ax >= ay * TAN_LIMIT ? "x" : "y";
}

/** 70/30 EMA velocity, px/ms.
 * @param prev — the previous EMA value
 * @param dx — the last horizontal delta
 * @param dt — the elapsed time for that delta (ms)
 */
export function emaVelocity(prev: number, dx: number, dt: number): number {
  if (dt <= 0) return prev;
  return prev * 0.7 + (dx / dt) * 0.3;
}

// Tab-rail swipe (the nav bar and the remote's device rail share one feel).
const RAIL_FLICK_V = 0.4; // px/ms — a throw faster than this advances one tab
const RAIL_FLICK_STALE_MS = 120; // ignore the throw if the finger paused before lifting
export const RAIL_RUBBER = 0.25; // drag ratio past the first / last tab (lower = firmer edge)

/**
 * The tab a released rail drag settles on: the nearest one, or at least one step
 * in the throw direction when the finger was still moving fast at release.
 */
export function railTarget(
  nearest: number,
  startIdx: number,
  count: number,
  vx: number,
  sinceMoveMs: number,
): number {
  if (sinceMoveMs >= RAIL_FLICK_STALE_MS || Math.abs(vx) <= RAIL_FLICK_V)
    return nearest;
  return vx > 0
    ? Math.min(count - 1, Math.max(nearest, startIdx + 1))
    : Math.max(0, Math.min(nearest, startIdx - 1));
}
