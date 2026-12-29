import { expect, test } from "bun:test";

import { blockAt } from "./wheel-image";

test("white is warm on the left and cool on the right", () => {
  expect(blockAt("white", -1, 0)).toEqual([255, 152, 56]);
  expect(blockAt("white", 1, 0)).toEqual([188, 210, 255]);
  expect(blockAt("white", 1, 1)).toBeNull();
});

test("a color wheel has white in the middle, then nothing, then the ring", () => {
  expect(blockAt("color", 0, 0)).toEqual([255, 246, 234]);
  expect(blockAt("color", 0.53, 0)).toBeNull();
  const [r, g, b] = blockAt("color", 0, -0.99)!; // the top is red
  expect(r).toBeGreaterThan(g);
  expect(r).toBeGreaterThan(b);
});
