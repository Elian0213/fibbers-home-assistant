import { describe, expect, test } from "bun:test";

import { readSavings } from "./savings";

const ATTRS = {
  goal: 12000,
  goal_date: "2031-09-30",
  progress_pct: 140,
  needed_this_period: 380,
  needed_per_payday: 760,
  paydays_left: 6,
  paydays_remaining: [
    { date: "2031-03-07", person: "Robin" },
    { date: "nope" },
  ],
  projected_at_goal_date: 11580,
  shortfall: 420,
  avg_per_payday: 690,
};

describe("readSavings", () => {
  test("reads the goal, clamps progress and drops bad paydays", () => {
    const s = readSavings("7450", ATTRS)!;
    expect(s.balance).toBe(7450);
    expect(s.avgPerPayday).toBe(690);
    expect(s.goal).toMatchObject({
      amount: 12000,
      date: "2031-09-30",
      progressPct: 100,
      neededThisPeriod: 380,
      neededPerPayday: 760,
      shortfall: 420,
    });
    expect(s.goal?.paydays).toEqual([{ date: "2031-03-07", person: "Robin" }]);
  });

  test("a bridge without needed_this_period: nothing to say about it", () => {
    const older = { ...ATTRS, needed_this_period: undefined };
    expect(readSavings("7450", older)?.goal?.neededThisPeriod).toBe(0);
  });

  test("no goal without an amount or a date", () => {
    expect(readSavings("10", { ...ATTRS, goal: null })?.goal).toBeNull();
    expect(readSavings("10", { ...ATTRS, goal: 0 })?.goal).toBeNull();
    expect(readSavings("10", { ...ATTRS, goal_date: "" })?.goal).toBeNull();
  });

  test("null when the balance is not a number", () => {
    expect(readSavings("unknown", ATTRS)).toBeNull();
  });
});
