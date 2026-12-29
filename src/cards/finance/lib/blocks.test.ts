import { describe, expect, test } from "bun:test";

import { goalBlocks, shareBlocks } from "./blocks";
import examples from "./fixtures/plan-page.json";
import { slices } from "./goal-circle";
import type { PlannedMove } from "./savings";

const move = (after: number, over: Partial<PlannedMove> = {}): PlannedMove => ({
  date: "2031-03-21",
  amount: 600,
  takenOut: 0,
  done: false,
  chosen: false,
  short: 0,
  after,
  ...over,
});

const count = (fills: string[]): Record<string, number> =>
  fills.reduce<Record<string, number>>(
    (n, f) => ({ ...n, [f]: (n[f] ?? 0) + 1 }),
    {},
  );

describe("the blocks of the goal", () => {
  test("of the example: saved, the next transfer, the later ones and the last", () => {
    const { balance, goal, plan } = examples.savings;
    const parts = slices(
      balance,
      goal,
      plan.map((m) => move(m.after, m)),
    );
    const fills = goalBlocks(balance, goal, parts);
    expect(fills).toHaveLength(40);
    expect(count(fills)).toEqual({ ink: 25, mintsoft: 1, bar2: 12, mint: 2 });
    expect(fills[25]).toBe("mintsoft");
    expect(fills.slice(-2)).toEqual(["mint", "mint"]);
  });

  test("a next transfer of less than half a block still has one", () => {
    const parts = slices(6000, 12000, [move(6050), move(12000)]);
    expect(goalBlocks(6000, 12000, parts)[20]).toBe("mintsoft");
  });

  test("what the plan doesn't reach stays empty", () => {
    const parts = slices(0, 12000, [move(3000), move(6000)]);
    expect(count(goalBlocks(0, 12000, parts))).toEqual({
      mintsoft: 10,
      bar2: 10,
      track: 20,
    });
  });

  test("almost there: the transfers that are left still show", () => {
    const two = slices(11900, 12000, [move(11950), move(12000)]);
    expect(count(goalBlocks(11900, 12000, two))).toEqual({
      ink: 38,
      mintsoft: 1,
      mint: 1,
    });
    const last = slices(11990, 12000, [move(12000)]);
    expect(count(goalBlocks(11990, 12000, last))).toEqual({ ink: 39, mint: 1 });
  });

  test("without a plan it is only full once it's reached", () => {
    expect(count(goalBlocks(11999, 12000, []))).toEqual({ ink: 39, track: 1 });
  });

  test("a small last transfer has the last block", () => {
    const parts = slices(954, 1000, [
      move(962),
      move(977),
      move(993),
      move(1005),
    ]);
    expect(goalBlocks(954, 1000, parts).at(-1)).toBe("mint");
  });

  test("a plan that stops just short leaves the last block empty", () => {
    const parts = slices(11900, 12000, [move(11950)]);
    expect(goalBlocks(11900, 12000, parts).slice(-2)).toEqual([
      "mintsoft",
      "track",
    ]);
  });

  test("the first savings show", () => {
    const parts = slices(100, 12000, [move(200), move(12000)]);
    expect(goalBlocks(100, 12000, parts).slice(0, 2)).toEqual([
      "ink",
      "mintsoft",
    ]);
  });

  test("a goal that is reached is all mint, one below zero is empty", () => {
    expect(count(goalBlocks(12500, 12000, []))).toEqual({ mint: 40 });
    expect(count(goalBlocks(-10, 12000, []))).toEqual({ track: 40 });
  });
});

describe("the blocks of a share", () => {
  const full = (share: number): number =>
    shareBlocks(share, 24, "ink", "orange").filter((f) => f === "ink").length;

  test("follow the share", () => {
    expect(full(0.54)).toBe(13);
    expect(full(0)).toBe(0);
    expect(full(1)).toBe(24);
    expect(full(-0.4)).toBe(0);
    expect(full(1.4)).toBe(24);
  });

  test("a bit short or a bit left always shows", () => {
    expect(full(0.999)).toBe(23);
    expect(full(0.001)).toBe(1);
  });
});
