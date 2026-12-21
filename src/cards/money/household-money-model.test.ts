/* Unit tests for the incomes, fixed costs and essentials notice of the day budget sensor. */
import { describe, expect, test } from "bun:test";

import {
  essentialsNotice,
  readFixedCosts,
  readIncomes,
  sumStates,
} from "./household-money-model";

const TODAY = "2026-12-21";

const ATTRS = {
  period: {
    start: "2026-12-18",
    end: "2027-01-24",
    day_index: 4,
    days_total: 38,
  },
  today: { budget: 0, spent: 4.5, left: 0 },
  next_income: { date: "2026-12-24", person: "Person B", amount: 2000 },
  incomes: [
    {
      person: "Person B",
      kind: "salary",
      last_date: "2026-11-24",
      last_amount: 1900,
      next_date: "2026-12-24",
      amount: 2000,
      late: false,
    },
    {
      person: "Person A",
      kind: "salary",
      payer: "Employer A",
      last_date: "2026-12-18",
      last_amount: 3100,
      next_date: "2027-01-25",
      amount: 3000,
      late: false,
    },
    {
      person: "Household",
      kind: "allowance",
      last_date: "2026-11-20",
      last_amount: 100,
      next_date: "2026-12-20",
      amount: 100,
      late: true,
    },
    { kind: "salary" },
  ],
  fixed_costs: [
    { name: "Rent", owner: null, day: 1, amount: 1000, status: "open" },
    { name: "Energy", owner: "Person A", day: 28, amount: 150, status: "open" },
    {
      name: "Insurance",
      owner: "Person B",
      day: 20,
      amount: 50,
      status: "paid",
    },
    { name: "Phone", owner: "Person A", day: 31, amount: 20, status: "open" },
    { name: "broken" },
  ],
};

describe("readIncomes", () => {
  const { rows, received, toCome } = readIncomes(ATTRS, TODAY);

  test("received in the period, expected, late; received first", () => {
    expect(rows.map((r) => [r.person, r.state])).toEqual([
      ["Person A", "received"],
      ["Household", "late"],
      ["Person B", "expected"],
    ]);
  });

  test("the received one shows what came, the others what is expected", () => {
    expect(rows[0]).toMatchObject({
      amount: 3100,
      date: "2026-12-18",
      payer: "Employer A",
    });
    expect(rows[2]).toMatchObject({
      amount: 2000,
      date: "2026-12-24",
      days: 3,
    });
    expect(rows[1].days).toBe(-1);
  });

  test("totals: received, and still to come (late included)", () => {
    expect(received).toBe(3100);
    expect(toCome).toBe(2100);
  });

  test("without a period: received while the next one is still ahead", () => {
    const noPeriod = { ...ATTRS, period: undefined };
    const states = readIncomes(noPeriod, TODAY).rows.map((r) => [
      r.person,
      r.state,
    ]);
    expect(states).toEqual([
      ["Person A", "received"],
      ["Household", "late"],
      ["Person B", "expected"],
    ]);
  });

  test("no incomes attribute: nothing", () => {
    expect(readIncomes({}, TODAY)).toEqual({
      rows: [],
      received: 0,
      toCome: 0,
    });
  });
});

describe("readFixedCosts", () => {
  const f = readFixedCosts(ATTRS, TODAY);

  test("open by due date first, then paid; malformed dropped", () => {
    expect(f.rows.map((r) => r.name)).toEqual([
      "Energy",
      "Phone",
      "Rent",
      "Insurance",
    ]);
  });

  test("due: the day on or after the period start; short months clamp", () => {
    const due = Object.fromEntries(f.rows.map((r) => [r.name, r.due]));
    expect(due).toEqual({
      Energy: "2026-12-28",
      Phone: "2026-12-31",
      Rent: "2027-01-01",
      Insurance: "2026-12-20",
    });
    const feb = readFixedCosts(
      {
        period: { start: "2027-02-01", end: "2027-02-27" },
        fixed_costs: [{ name: "X", day: 31, amount: 1 }],
      },
      TODAY,
    );
    expect(feb.rows[0].due).toBe("2027-02-28");
  });

  test("totals", () => {
    expect(f.total).toBe(1220);
    expect(f.paidTotal).toBe(50);
    expect(f.openTotal).toBe(1170);
  });
});

describe("essentialsNotice", () => {
  test("no budget today and the income still ahead", () => {
    expect(essentialsNotice(ATTRS, TODAY)).toEqual({
      date: "2026-12-24",
      person: "Person B",
      days: 3,
      amount: 2000,
    });
  });

  test("a budget today, or the income today or past: none", () => {
    expect(
      essentialsNotice({ ...ATTRS, today: { budget: 12 } }, TODAY),
    ).toBeNull();
    expect(essentialsNotice(ATTRS, "2026-12-24")).toBeNull();
    expect(essentialsNotice({}, TODAY)).toBeNull();
  });
});

describe("sumStates", () => {
  test("adds the numeric states, null when none", () => {
    const states = {
      a: { state: "10.5" },
      b: { state: "20.25" },
      c: { state: "unavailable" },
    };
    expect(sumStates(states, ["a", "b", "c", "missing"])).toBe(30.75);
    expect(sumStates(states, ["c"])).toBeNull();
  });
});
