/* Unit tests for the shared slide math: axis lock, velocity and where the tabs end up. */
import { describe, expect, test } from "bun:test";

import { railTarget, lockAxis, emaVelocity, SLOP } from "./slide-math";

describe("lockAxis", () => {
  test("inside the slop radius is undecided (null)", () => {
    expect(lockAxis(3, 3)).toBeNull();
    expect(lockAxis(SLOP - 1, 0)).toBeNull();
  });

  test("a 45° drag locks to 'y' — the cone is strict (30° of horizontal)", () => {
    expect(lockAxis(30, 30)).toBe("y");
  });

  test("pure horizontal locks to 'x'", () => {
    expect(lockAxis(40, 0)).toBe("x");
    expect(lockAxis(-40, 2)).toBe("x");
  });
});

describe("emaVelocity", () => {
  test("ignores a non-positive dt (keeps the previous value)", () => {
    expect(emaVelocity(0.5, 20, 0)).toBe(0.5);
    expect(emaVelocity(0.5, 20, -4)).toBe(0.5);
  });

  test("blends 70/30 toward the new sample", () => {
    // 0 * 0.7 + (30/10) * 0.3 = 0.9
    expect(emaVelocity(0, 30, 10)).toBeCloseTo(0.9, 6);
  });
});

describe("railTarget", () => {
  test("a slow release settles on the nearest tab", () => {
    expect(railTarget(2, 2, 5, 0.1, 10)).toBe(2);
  });
  test("a live flick advances at least one tab in the throw direction", () => {
    expect(railTarget(2, 2, 5, 0.6, 10)).toBe(3);
    expect(railTarget(2, 2, 5, -0.6, 10)).toBe(1);
  });
  test("a flick never leaves the rail", () => {
    expect(railTarget(4, 4, 5, 0.9, 10)).toBe(4);
    expect(railTarget(0, 0, 5, -0.9, 10)).toBe(0);
  });
  test("a stale flick (finger paused) is ignored", () => {
    expect(railTarget(2, 2, 5, 0.9, 200)).toBe(2);
  });
});
