import { describe, expect, test } from "bun:test";

import { milestone, slices } from "./goal-circle";
import examples from "./fixtures/plan-page.json";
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

const { balance, goal, plan, title } = examples.savings;

describe("the slices", () => {
  test("of the example: clockwise from what is saved to the top", () => {
    const found = slices(
      balance,
      goal,
      plan.map((m) => move(m.after, m)),
    );
    expect(found.map((s) => s.kind)).toEqual([
      "next",
      ...Array(6).fill("later"),
      "reaches",
    ]);
    expect(found[0].from).toBeCloseTo(7450 / 12000);
    found.slice(1).forEach((s, i) => expect(s.from).toBe(found[i].to));
    expect(found.at(-1)?.to).toBe(1);
  });

  test("leave out what is moved already", () => {
    expect(slices(50, 100, [move(50, { done: true }), move(100)])).toHaveLength(
      1,
    );
  });

  test("the only transfer left is the one that reaches the goal", () => {
    expect(slices(50, 100, [move(100)])[0]).toMatchObject({
      kind: "reaches",
      from: 0.5,
      to: 1,
    });
  });

  test("past the goal the circle ends at the top and the amount stays", () => {
    const [slice, extra] = slices(90, 100, [move(130), move(140)]);
    expect(slice).toMatchObject({ kind: "reaches", to: 1 });
    expect(slice.move.after).toBe(130);
    expect(extra).toMatchObject({ kind: "later", from: 1, to: 1 });
  });

  test("a goal that was reached before has none in green", () => {
    expect(slices(100, 100, [move(120)])[0].kind).toBe("next");
  });

  test("a balance below zero starts at the top", () => {
    expect(slices(-20, 100, [move(50)])[0]).toMatchObject({ from: 0, to: 0.5 });
  });
});

describe("the title", () => {
  test("of the example", () => {
    expect(milestone(balance, goal)).toBe(title as never);
  });

  test.each([
    [0, "to_go"],
    [44.99, "to_go"],
    [45, "halfway"],
    [54.99, "halfway"],
    [55, "past_halfway"],
    [89.99, "past_halfway"],
    [90, "almost"],
    [99.99, "almost"],
    [100, "reached"],
    [130, "reached"],
  ])("at %p%% it is %p", (saved, name) => {
    expect(milestone(saved, 100)).toBe(name as never);
    expect(milestone(saved * 120, 12000)).toBe(name as never);
  });
});
