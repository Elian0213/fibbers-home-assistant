import { describe, expect, test } from "bun:test";

import { joinParts, readCalculation, sumLines } from "./calculation";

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

  test("the account set aside has its name and what it is for", () => {
    const row = {
      key: "set_aside",
      section: "out",
      name: "Buffer",
      for: "rent",
      amount: 0,
      done: -845,
      expected: 845,
    };
    const c = readCalculation({ ...CALC, lines: [row] })!;
    expect(sumLines(c, "out")).toMatchObject([
      { name: "Buffer", purpose: "rent", amount: 0, done: -845, expected: 845 },
    ]);
    const other = readCalculation({ ...CALC, lines: [{ ...row, for: "fun" }] });
    expect(other?.lines[0].purpose).toBeNull();
  });

  test("null without it, or with a part missing", () => {
    expect(readCalculation(undefined)).toBeNull();
    expect(readCalculation(null)).toBeNull();
    expect(readCalculation({ ...CALC, lines: [] })).toBeNull();
    expect(readCalculation({ ...CALC, parts: undefined })).toBeNull();
    expect(readCalculation({ ...CALC, next_payday: null })).toBeNull();
  });
});

describe("sumLines", () => {
  const line = (key: string, amount: number, rest = {}) => ({
    key,
    section: "in",
    amount,
    done: amount,
    expected: 0,
    ...rest,
  });
  const linesOf = (lines: unknown[]) =>
    sumLines(readCalculation({ ...CALC, lines })!, "in");

  test("allowances of one kind are one line, with the first day to come", () => {
    const care = { name: "zorgtoeslag" };
    const [l, other] = linesOf([
      line("allowance", 87, { ...care, person: "Sam", done_on: "2031-02-21" }),
      line("allowance", 87, {
        ...care,
        person: "Robin",
        done: 0,
        expected: 87,
        expected_on: "2031-03-07",
      }),
      line("allowance", 50, { name: "huurtoeslag" }),
    ]);
    expect(l).toMatchObject({
      name: "zorgtoeslag",
      person: null,
      amount: 174,
      done: 87,
      expected: 87,
      doneOn: "2031-02-21",
      expectedOn: "2031-03-07",
    });
    expect(other.amount).toBe(50);
  });

  test("other income and what was on the accounts are one line", () => {
    const [salary, other] = linesOf([
      line("salary", 1710),
      line("other_income", 36),
      line("opening", -10),
    ]);
    expect(salary.key).toBe("salary");
    expect([other.key, other.amount]).toEqual(["other", 26]);
    expect(other.parts.map((p) => p.key)).toEqual(["other_income", "opening"]);
  });

  test("only the lines of the section", () => {
    const c = readCalculation(CALC)!;
    expect(sumLines(c, "out").map((l) => l.key)).toEqual(["spent"]);
  });
});

describe("joinParts", () => {
  const part = (start: string, end: string, days: number, perDay: number) => ({
    start,
    end,
    days,
    perDay,
  });
  const join = (...parts: ReturnType<typeof part>[]) =>
    joinParts(parts, (p) => p.perDay);

  test("parts after each other with the same cents a day are one", () => {
    expect(
      join(
        part("2031-03-03", "2031-03-06", 4, 40.001),
        part("2031-03-07", "2031-03-10", 4, 39.999),
        part("2031-03-11", "2031-03-20", 10, 40.01),
      ),
    ).toEqual([
      part("2031-03-03", "2031-03-10", 8, 39.999),
      part("2031-03-11", "2031-03-20", 10, 40.01),
    ]);
  });

  test("the same amount with another between stays apart", () => {
    expect(
      join(
        part("2031-03-03", "2031-03-03", 1, 40),
        part("2031-03-04", "2031-03-04", 1, 50),
        part("2031-03-05", "2031-03-05", 1, 40),
      ),
    ).toHaveLength(3);
  });

  test("the sum joins its parts and keeps the income after them", () => {
    const raise = { date: "2031-03-07", person: "Sam" };
    const { parts } = readCalculation({
      ...CALC,
      parts: [
        { start: "2031-03-03", end: "2031-03-04", days: 2, per_day: 30 },
        {
          start: "2031-03-05",
          end: "2031-03-06",
          days: 2,
          per_day: 30,
          income: raise,
        },
        { start: "2031-03-07", end: "2031-03-20", days: 14, per_day: 45 },
      ],
    })!;
    expect(parts.map((p) => [p.start, p.days, p.income])).toEqual([
      ["2031-03-03", 4, raise],
      ["2031-03-07", 14, null],
    ]);
  });
});
