import { describe, expect, test } from "bun:test";

import { readCalculation } from "./calculation";

const CALC = {
  since: "2031-02-21",
  next_payday: { date: "2031-03-21", person: "Robin" },
  lines: [
    {
      key: "salary",
      section: "in",
      person: "Robin",
      name: null,
      amount: 2000,
      done: 0,
      expected: 2000,
      done_on: null,
      expected_on: "2031-03-07",
      late: false,
    },
    { key: "spent", section: "out", amount: -500, done: -500, expected: 0 },
    { nokey: true },
  ],
  total_in: 2000,
  remaining: 1500,
  parts: [
    {
      start: "2031-03-03",
      end: "2031-03-20",
      days: 18,
      per_day: 83.33,
      income: null,
    },
  ],
};

describe("readCalculation", () => {
  test("reads the lines and the parts as the bridge says them", () => {
    const c = readCalculation(CALC)!;
    expect(c.lines.map((l) => [l.key, l.section, l.amount])).toEqual([
      ["salary", "in", 2000],
      ["spent", "out", -500],
    ]);
    expect(c.lines[0]).toMatchObject({
      person: "Robin",
      expectedOn: "2031-03-07",
      doneOn: null,
    });
    expect(c.payday).toEqual({ date: "2031-03-21", person: "Robin" });
    expect([c.totalIn, c.remaining]).toEqual([2000, 1500]);
    expect(c.parts[0]).toMatchObject({ days: 18, perDay: 83.33, income: null });
  });

  test("null from a bridge without it, or with a part missing", () => {
    expect(readCalculation(undefined)).toBeNull();
    expect(readCalculation(null)).toBeNull();
    expect(readCalculation({ ...CALC, lines: [] })).toBeNull();
    expect(readCalculation({ ...CALC, parts: undefined })).toBeNull();
    expect(readCalculation({ ...CALC, next_payday: null })).toBeNull();
  });
});
