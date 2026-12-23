import { describe, expect, test } from "bun:test";

import {
  billsFor,
  billsOn,
  budgetTone,
  daysOfBudget,
  notSeen,
  readDayBudget,
  salaryBefore,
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
        days: 18,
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
      days: 18,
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
      holiday: null,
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
        expected: true,
      },
      {
        person: "Robin",
        kind: "salary",
        name: null,
        date: "2031-03-07",
        amount: 1960,
        late: false,
        expected: true,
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
  test("a budget is judged against a usual day", () => {
    expect(budgetTone(54, 90)).toBe("good");
    expect(budgetTone(53, 90)).toBe("reserved");
    expect(budgetTone(0, 90)).toBe("over");
    // Today keeps the colour it started with until it is overspent.
    expect(budgetTone(60, 90, 0)).toBe("good");
    expect(budgetTone(60, 90, -1)).toBe("over");
  });

  test("without a usual day a budget is only good or gone", () => {
    expect(budgetTone(1, null)).toBe("good");
    expect(budgetTone(0, null)).toBe("over");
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
    group: null,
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
    const attrs = {
      usual_per_day: 90,
      lasts_until: "2031-03-12",
      income_check: null,
    };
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

  test("an older bridge means another day by its date, so it isn't shown", () => {
    const older = { usual_per_day: 90, lasts_until: "2031-03-12" };
    expect(usual({ ...older, below_usual: true })).toBeNull();
  });
});

describe("from a bridge with a savings choice, groups and insights", () => {
  const m = readDayBudget({
    ...ATTRS,
    saving: {
      amount: 350,
      calculated: 400,
      saved: 100,
      date: "2031-03-07",
      number: "number.save",
      reset: "button.reset",
    },
    insights: {
      per_day: 90,
      streak: 2,
      days: [
        { date: "2031-03-01", spent: 10, known: true },
        { date: "2031-03-02", spent: 0, known: false },
      ],
      good: [{ kind: "saved", params: { amount: 100 }, opens: "savings" }],
      watch: [{ params: {} }],
    },
    fixed_costs_due: [
      { name: "Landlord Co", due_date: "2031-03-07", group: "rent" },
      { name: "Streamly", due_date: "2031-03-08", group: "music" },
    ],
  })!;

  test("what is still to save, and the entities that keep a choice", () => {
    expect(m.saving).toMatchObject({ amount: 350, number: "number.save" });
  });

  test("an unknown group is none", () => {
    expect(m.bills.map((b) => b.group)).toEqual(["rent", null]);
  });

  test("insights keep the bridge's lines and drop broken ones", () => {
    expect(m.insights?.days.map((d) => d.known)).toEqual([true, false]);
    expect(m.insights?.good[0].params).toEqual({ amount: 100 });
    expect(m.insights?.watch).toEqual([]);
  });

  test("an older bridge has none of it", () => {
    const old = readDayBudget(ATTRS)!;
    expect([old.saving, old.insights, old.usualPerDay]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe("another salary before payday", () => {
  const income = (person: string, kind: string, next_date: string) => ({
    person,
    kind,
    next_date,
    amount: 2000,
  });
  const before = (...incomes: object[]) =>
    salaryBefore(readDayBudget({ ...ATTRS, incomes })!);

  test("the first one after today, never an allowance", () => {
    expect(
      before(
        income("Sam", "salary", "2031-03-21"),
        income("Sam", "allowance", "2031-03-05"),
        income("Robin", "salary", "2031-03-07"),
      ),
    ).toEqual({ person: "Robin", days: 4 });
  });

  test("one that is in already isn't to come", () => {
    const robin = income("Robin", "salary", "2031-03-07");
    expect(before({ ...robin, expected: false })).toBeNull();
    expect(before({ ...robin, expected: true })?.person).toBe("Robin");
  });

  test("none when the next salary is payday itself, or later", () => {
    expect(
      before(
        income("Sam", "salary", "2031-03-21"),
        income("Robin", "salary", "2031-03-28"),
      ),
    ).toBeNull();
    expect(before(income("Robin", "salary", "2031-03-03"))).toBeNull();
  });
});

test("what is not booked yet, per balance sensor", () => {
  const read = (unbooked: unknown) =>
    readDayBudget({ ...ATTRS, unbooked })!.unbooked;
  const accounts = [
    { account: "Joint", amount: 37, entity: "sensor.joint" },
    { account: "Robin", amount: 20, entity: null },
  ];
  expect(read({ total: 57, today: 37, accounts })).toEqual({
    total: 57,
    accounts: [{ entity: "sensor.joint", amount: 37 }],
  });
  expect(read({ total: 0, today: 0, accounts: [] })).toBeNull();
  expect(read(null)).toBeNull();
  // A bridge before 0.10.1.
  expect(read(undefined)).toBeNull();
});

describe("what the bank has reported", () => {
  const read = (attrs: object) => readDayBudget({ ...ATTRS, ...attrs })!;

  test("up to yesterday, by the bridge's own day, or an earlier one", () => {
    expect(read({ reported_until: "2031-03-02" }).reported).toEqual({
      until: "2031-03-02",
      yesterday: true,
    });
    expect(read({ reported_until: "2031-03-01" }).reported).toEqual({
      until: "2031-03-01",
      yesterday: false,
    });
    expect(read({ reported_until: null }).reported).toBeNull();
    expect(read({}).reported).toBeNull();
  });

  test("what yesterday cost, with its budget when that is known", () => {
    const yesterday = { date: "2031-03-02", spent: 83.3, budget: 44.22 };
    expect(read({ yesterday }).yesterday).toEqual({
      spent: 83.3,
      budget: 44.22,
    });
    expect(
      read({ yesterday: { ...yesterday, budget: null } }).yesterday,
    ).toEqual({ spent: 83.3, budget: null });
    expect(read({ yesterday: null }).yesterday).toBeNull();
    expect(read({}).yesterday).toBeNull();
  });
});

test("an amount in days of the budget, rounded up", () => {
  expect(daysOfBudget(84.1, 42.05)).toBe(2);
  expect(daysOfBudget(84.11, 42.05)).toBe(3);
  expect(daysOfBudget(10, 42.05)).toBe(1);
  expect(daysOfBudget(10, 0)).toBe(0);
});

test("the income that may be the salary", () => {
  const check = (income_check: unknown) =>
    readDayBudget({ ...ATTRS, income_check })?.incomeCheck;
  expect(check({ question: "abc", person: "Robin" })).toBe(true);
  expect(check(null)).toBe(false);
  expect(check(undefined)).toBe(false);
});
