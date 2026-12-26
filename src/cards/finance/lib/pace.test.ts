import { describe, expect, test } from "bun:test";

import cases from "./fixtures/savings-habits.json";
import { paceBars } from "./pace";

const periods = (saved: number[]) =>
  saved.map((amount, i) => ({
    start: `2030-${String(i + 1).padStart(2, "0")}-21`,
    saved: amount,
    partial: i === saved.length - 1,
  }));
const kinds = (saved: number[], needed = 600) =>
  paceBars(periods(saved), needed).bars.map((b) => b.kind);

describe("the bars of what was saved", () => {
  test.each(cases)("$name: as many made it as the bridge counts", (c) => {
    const made = kinds(c.saved, c.needed).filter((kind) => kind === "made");
    expect(made).toHaveLength(c.made);
  });

  test("a running period that isn't there yet is open, not short", () => {
    expect(kinds([600, 100, 0, -200, 100])).toEqual([
      "made",
      "short",
      "short",
      "taken",
      "open",
    ]);
    expect(kinds([100, 599.6])).toEqual(["short", "made"]);
    expect(kinds([100, -50])).toEqual(["short", "taken"]);
  });

  test("less than half a euro taken out is nothing", () => {
    expect(kinds([-0.4, 700])).toEqual(["short", "made"]);
  });

  test("the highest of the bars and the line is the top", () => {
    const high = paceBars(periods([300, -2000, 1000]), 600);
    expect(high.bars.map((b) => b.height)).toEqual([0.3, 0, 1]);
    expect(high.line).toBe(0.6);
    const low = paceBars(periods([300, 150]), 600);
    expect(low.bars.map((b) => b.height)).toEqual([0.5, 0.25]);
    expect(low.line).toBe(1);
  });
});
