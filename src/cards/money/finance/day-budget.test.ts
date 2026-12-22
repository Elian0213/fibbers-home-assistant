import { describe, expect, test } from "bun:test";

import {
  billsFor,
  billsOn,
  isTight,
  notSeen,
  readDayBudget,
  type Bill,
} from "./day-budget";

const day = (date: string, budget: number, note_key = "normal") => ({
  date,
  budget,
  note_key,
  note_params: {},
});

const ATTRS = {
  today: { date: "2031-03-03", budget: 42, spent: 16, left: 26 },
  week_from_tomorrow: {
    days: [day("2031-03-04", 51), "junk", day("2031-03-05", 0, "tight")],
  },
  period: {
    start: "2031-02-21",
    end: "2031-03-20",
    day_index: 11,
    days_total: 28,
  },
  next_income: { date: "2031-03-07", person: "Robin", amount: "1960" },
  explanation_key: "until_income",
  explanation_params: { per_day: 51, days: 4 },
  fixed_costs_due: [
    {
      name: "Polder Water",
      owner: "Sam",
      due_date: "2031-03-04",
      amount: 31,
      status: "late",
      days_late: 2,
    },
    { name: "No date", amount: 5 },
    {
      name: "Streamly",
      owner: null,
      due_date: "2031-03-16",
      amount: 9,
      status: "weird",
    },
  ],
  incomes: [
    {
      person: "Robin",
      kind: "salary",
      next_date: "2031-03-07",
      amount: 1960,
      late: false,
      name: null,
    },
    {
      person: "Joint",
      kind: "allowance",
      next_date: "2031-03-04",
      amount: "42",
      late: true,
      name: "zorgtoeslag",
    },
    { person: "Sam", kind: "salary", next_date: null, amount: 10 },
  ],
  fixed_costs_summary: {
    paid: { count: 1, total: 31 },
    open: { count: 4, total: 1068 },
    late: { count: 1, total: 24 },
    to_keep: 1092,
  },
};

describe("readDayBudget", () => {
  test("the period's flow and the next period, from a newer bridge", () => {
    expect(readDayBudget(ATTRS)).toMatchObject({
      flow: null,
      nextPeriod: null,
    });
    const m = readDayBudget({
      ...ATTRS,
      period_flow: {
        until: "2031-03-20",
        bills: 90,
        to_savings: 40,
        free: 300,
      },
      next_period: {
        start: "2031-03-21",
        income: 3000,
        bills: 1200,
        to_savings: 500,
        free: 1300,
      },
    })!;
    expect(m.flow).toEqual({
      until: "2031-03-20",
      bills: 90,
      toSavings: 40,
      free: 300,
    });
    expect(m.nextPeriod).toMatchObject({ start: "2031-03-21", free: 1300 });
  });

  test("today leads the days, malformed days and bills are dropped", () => {
    const m = readDayBudget(ATTRS)!;
    expect(m.today.left).toBe(26);
    expect(m.days.map((d) => d.date)).toEqual([
      "2031-03-03",
      "2031-03-04",
      "2031-03-05",
    ]);
    expect(m.days[0]).toEqual({
      date: "2031-03-03",
      budget: 26,
      note: { key: "today" },
    });
    expect(m.bills.map((b) => b.name)).toEqual(["Polder Water", "Streamly"]);
    expect(m.bills[1].status).toBe("open");
    expect(m.bills[0].daysLate).toBe(2);
  });

  test("period, next income, explanation and totals as the bridge sends them", () => {
    const m = readDayBudget(ATTRS)!;
    expect(m.period).toEqual({
      start: "2031-02-21",
      end: "2031-03-20",
      day: 11,
      days: 28,
    });
    expect(m.nextIncome).toEqual({
      date: "2031-03-07",
      person: "Robin",
      amount: 1960,
    });
    expect(m.explanation?.key).toBe("until_income");
    expect(m.billTotals?.toKeep).toBe(1092);
  });

  test("incomes by date, without the ones that have no date", () => {
    const m = readDayBudget(ATTRS)!;
    expect(m.incomes).toEqual([
      {
        person: "Joint",
        kind: "allowance",
        name: "zorgtoeslag",
        date: "2031-03-04",
        amount: 42,
        late: true,
      },
      {
        person: "Robin",
        kind: "salary",
        name: null,
        date: "2031-03-07",
        amount: 1960,
        late: false,
      },
    ]);
  });

  test("null without today or the week; the optional parts may be missing", () => {
    expect(readDayBudget({})).toBeNull();
    expect(readDayBudget({ today: ATTRS.today })).toBeNull();
    const m = readDayBudget({ today: ATTRS.today, week_from_tomorrow: {} })!;
    expect(m.days).toHaveLength(1);
    expect(m.period).toBeNull();
    expect(m.nextIncome).toBeNull();
    expect(m.explanation).toBeNull();
    expect(m.billTotals).toBeNull();
  });
});

describe("days and bills", () => {
  test("a day with nothing to spend or marked tight is tight", () => {
    const m = readDayBudget(ATTRS)!;
    expect(isTight(m.days[1])).toBe(false);
    expect(isTight(m.days[2])).toBe(true);
  });

  test("the bills of one day", () => {
    const m = readDayBudget(ATTRS)!;
    expect(billsOn(m.bills, "2031-03-04").map((b) => b.name)).toEqual([
      "Polder Water",
    ]);
    expect(billsOn(m.bills, "2031-03-05")).toEqual([]);
  });

  const bill = (name: string, status: Bill["status"], date: string): Bill => ({
    name,
    owner: null,
    date,
    amount: 10,
    status,
    paidOn: null,
    daysLate: 0,
    rent: false,
  });
  const BILLS = [
    bill("Paid early", "paid", "2031-03-01"),
    bill("Open later", "open", "2031-03-20"),
    bill("Open sooner", "open", "2031-03-02"),
    bill("Late", "late", "2031-03-10"),
  ];

  test("a tab's bills, late first, then by date", () => {
    const names = (f: Parameters<typeof billsFor>[1]) =>
      billsFor(BILLS, f).map((b) => b.name);
    expect(names("to_pay")).toEqual(["Late", "Open sooner", "Open later"]);
    expect(names("paid")).toEqual(["Paid early"]);
    expect(names("all")).toHaveLength(4);
  });

  test("an open bill past its day is not seen yet", () => {
    expect(notSeen(BILLS[2], "2031-03-03")).toBe(true);
    expect(notSeen(BILLS[2], "2031-03-02")).toBe(false);
    expect(notSeen(BILLS[0], "2031-03-03")).toBe(false);
  });
});

describe("usual spending", () => {
  const usual = (over: object) =>
    readDayBudget({
      today: { date: "2031-03-03", budget: 40, spent: 0, left: 40 },
      week_from_tomorrow: { days: [] },
      ...over,
    })?.belowUsual;

  test("only when the bridge says the budget is far below it", () => {
    const attrs = { usual_per_day: 90, lasts_until: "2031-03-12" };
    expect(usual({ ...attrs, below_usual: true })).toEqual({
      perDay: 90,
      lastsUntil: "2031-03-12",
    });
    expect(usual({ ...attrs, below_usual: false })).toBeNull();
  });

  test("a bridge without it, or without a date", () => {
    expect(usual({})).toBeNull();
    expect(usual({ below_usual: true, usual_per_day: 90 })).toBeNull();
  });
});
