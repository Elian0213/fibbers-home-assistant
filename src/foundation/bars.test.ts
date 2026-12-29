import { describe, expect, test } from "bun:test";

import { blockPath } from "./bars";

const shape = { size: 200, thick: 20, gap: 0 };
const points = (path: string) =>
  [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[A-Z])/g)].map((m) => [
    Number(m[1]),
    Number(m[2]),
  ]);

describe("blockPath", () => {
  test("the first of four is the top right quarter", () => {
    expect(points(blockPath(0, 4, shape))).toEqual([
      [100, 0],
      [200, 100],
      [180, 100],
      [100, 20],
    ]);
  });

  test("a gap takes the same from both ends", () => {
    const [from, to] = points(blockPath(0, 2, { ...shape, gap: 4 }));
    expect(from[0] - 100).toBeCloseTo(2, 1);
    expect(to[0] - 100).toBeCloseTo(2, 1);
  });
});
