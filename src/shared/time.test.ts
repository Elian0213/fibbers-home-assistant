import { describe, expect, test } from "bun:test";

import { fmtTime, livePosition } from "./time";

describe("livePosition", () => {
  test("adds elapsed wall time while playing", () => {
    const p = livePosition(300, 1000, true, 6000, 5400);
    expect(p).toEqual({ pos: 305, dur: 5400 });
  });
  test("paused holds the reported position", () => {
    expect(livePosition(300, 1000, false, 6000, 5400)?.pos).toBe(300);
  });
  test("clamps to duration", () => {
    expect(livePosition(5399, 0, true, 10000, 5400)?.pos).toBe(5400);
  });
  test("null when position/duration are unusable", () => {
    expect(livePosition(NaN, 0, true, 0, 100)).toBeNull();
    expect(livePosition(10, 0, true, 0, 0)).toBeNull();
  });
});

describe("fmtTime", () => {
  test("m:ss under an hour, h:mm:ss past it, floored at 0", () => {
    expect(fmtTime(0)).toBe("0:00");
    expect(fmtTime(65)).toBe("1:05");
    expect(fmtTime(3661)).toBe("1:01:01");
    expect(fmtTime(-5)).toBe("0:00");
  });
});
