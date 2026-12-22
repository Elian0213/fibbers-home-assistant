import { expect, test } from "bun:test";

import { readInsights, underUsual } from "./insights";

const DAYS = [
  { date: "2031-03-01", spent: 90 },
  { date: "2031-03-02", spent: 0, known: false },
];

test("reads the days and lines, malformed ones left out", () => {
  const i = readInsights({
    per_day: 90,
    streak: 3,
    days: [...DAYS, { spent: 5 }],
    good: [{ kind: "saved", params: { amount: 10 }, opens: "savings" }, {}],
  })!;
  expect(i.days).toHaveLength(2);
  expect(i.good.map((l) => l.kind)).toEqual(["saved"]);
  expect(i.watch).toEqual([]);
});

test("nothing from a bridge without insights", () => {
  expect(readInsights(undefined)).toBeNull();
  expect(readInsights({ days: [] })).toBeNull();
});

test("a day at usual counts, a day the bank hasn't reported doesn't", () => {
  const [atUsual, unknown] = readInsights({ days: DAYS })!.days;
  expect(underUsual(atUsual, 90)).toBe(true);
  expect(underUsual(atUsual, 89.99)).toBe(false);
  expect(underUsual(unknown, 90)).toBe(false);
});
