import { expect, test } from "bun:test";

import { readInsights, verdict, type Plan } from "./insights";

const PLAN = {
  per_day: 60,
  days: 10,
  planned: 600,
  spent: 630,
  difference: -30,
};
const DAYS = [
  { date: "2031-03-01", spent: 40, known: true, within: true },
  { date: "2031-03-02", spent: 0, known: false, within: false },
];
const line = (kind: string) => ({ kind, params: {}, opens: "progress" });

const plan = (days: number, difference: number): Plan => ({
  perDay: 60,
  days,
  planned: 60 * days,
  spent: 60 * days - difference,
  difference,
});

test("reads the plan, days and lines, malformed ones left out", () => {
  const i = readInsights({
    plan: PLAN,
    days: [...DAYS, { spent: 5 }],
    good: [line("less_per_day"), {}],
  })!;
  expect(i.plan).toEqual(plan(10, -30));
  expect(i.days.map((d) => [d.known, d.within])).toEqual([
    [true, true],
    [false, false],
  ]);
  expect(i.good.map((l) => l.kind)).toEqual(["less_per_day"]);
  expect(i.watch).toEqual([]);
});

test("no plan on payday itself, or from a bridge without one", () => {
  expect(readInsights({ plan: null, days: [] })?.plan).toBeNull();
  expect(readInsights({ per_day: 90, streak: 5, days: DAYS })?.plan).toBeNull();
  expect(readInsights(undefined)).toBeNull();
});

test("over plan, only spending less than usual still goes well", () => {
  const good = ["less_per_day", "streak", "saved_month", "month_less"].map(
    line,
  );
  const kinds = (difference: number) =>
    readInsights({ plan: { ...PLAN, difference }, good })!.good.map(
      (l) => l.kind,
    );
  expect(kinds(-30)).toEqual(["less_per_day", "saved_month"]);
  expect(kinds(30)).toHaveLength(4);
});

test("less than a euro a day either way is on plan", () => {
  expect(verdict(plan(10, -9.99))).toBe("on");
  expect(verdict(plan(10, 9.99))).toBe("on");
  expect(verdict(plan(10, -10))).toBe("over");
  expect(verdict(plan(10, 10))).toBe("under");
});
