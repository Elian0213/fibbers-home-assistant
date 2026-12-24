import { describe, expect, test } from "bun:test";

import {
  billRowName,
  billSections,
  groupBills,
  nextWeek,
  readyFor,
} from "./bill-groups";
import type { Bill } from "./day-budget";

const bill = (name: string, date: string, rest: Partial<Bill> = {}): Bill => ({
  name,
  date,
  owner: null,
  amount: 10,
  status: "open",
  paidOn: null,
  daysLate: 0,
  rent: false,
  group: null,
  setAside: null,
  ...rest,
});

const rent = (date: string, rest: Partial<Bill> = {}) =>
  bill("Landlord Co", date, { group: "rent", amount: 422.5, ...rest });
const fee = (date: string) =>
  bill("Example Bank", date, { group: "bank_fees", amount: 3 });

describe("what is ready for a row", () => {
  const ready = (amount: number, all: boolean) => ({
    account: "Buffer",
    own: { amount, all },
    group: { amount: 500, all: false },
    groupCount: 2,
  });
  const [first, second] = [ready(422.5, true), ready(77.5, false)].map((s) =>
    rent("2031-03-07", { setAside: s }),
  );

  test("the group's own amount, when the row is all of it", () => {
    const [row] = groupBills([first, second]);
    expect(readyFor(row)).toEqual({
      account: "Buffer",
      amount: 500,
      all: false,
    });
  });

  test("of one bill its own", () => {
    const [row] = groupBills([second]);
    expect(readyFor(row)).toEqual({
      account: "Buffer",
      amount: 77.5,
      all: false,
    });
  });

  test("nothing when it isn't set aside, or the group is more than the row", () => {
    expect(readyFor(groupBills([rent("2031-03-07")])[0])).toBeNull();
    const [row] = groupBills([first, second, rent("2031-03-07")]);
    expect(readyFor(row)).toBeNull();
  });
});

describe("groupBills", () => {
  test("one row per group, in the place of its first bill", () => {
    const rows = groupBills([
      rent("2031-03-07"),
      bill("Streamly", "2031-03-07"),
      rent("2031-03-07"),
    ]);
    expect(rows.map((r) => [r.group, r.name, r.total])).toEqual([
      ["rent", "Landlord Co", 845],
      [null, "Streamly", 10],
    ]);
    expect(rows[0].parts).toHaveLength(2);
  });

  test("runs from the first to the last day of its parts", () => {
    const [row] = groupBills([fee("2031-03-18"), fee("2031-03-17")]);
    expect([row.start, row.end]).toEqual(["2031-03-17", "2031-03-18"]);
  });

  test("keeps the days of a group apart when asked", () => {
    const fees = [fee("2031-03-17"), fee("2031-03-18"), fee("2031-03-18")];
    expect(
      groupBills(fees, { sameDay: true }).map((r) => [r.group, r.total]),
    ).toEqual([
      [null, 3],
      ["bank_fees", 6],
    ]);
  });

  test("never joins bills without a group, whatever their name", () => {
    const twice = [bill("Gym", "2031-03-07"), bill("Gym", "2031-03-07")];
    expect(groupBills(twice)).toHaveLength(2);
  });
});

test("only a row of several bills has the group's name", () => {
  const [two] = groupBills([rent("2031-03-07"), rent("2031-03-07")]);
  const [one] = groupBills([rent("2031-03-07")]);
  expect(billRowName("en", two)).toBe("Rent");
  expect(billRowName("en", one)).toBe("Landlord Co");
});

test("the next week starts on Monday, also from a Monday or a Sunday", () => {
  const week = { start: "2031-03-10", end: "2031-03-16" };
  expect(nextWeek("2031-03-03")).toEqual(week);
  expect(nextWeek("2031-03-09")).toEqual(week);
});

describe("billSections", () => {
  const keys = (bills: Bill[]) =>
    billSections(bills, "2031-03-05").map((s) => [
      s.key,
      s.rows.map((r) => r.name).join(),
    ]);

  test("by week, late and paid apart, empty ones left out", () => {
    expect(
      keys([
        bill("After", "2031-03-17"),
        bill("Sunday", "2031-03-09"),
        bill("Unseen", "2031-03-02"),
        bill("Late", "2031-03-03", { status: "late" }),
        bill("Paid", "2031-03-12", { status: "paid", paidOn: "2031-03-04" }),
      ]),
    ).toEqual([
      ["late", "Late"],
      ["this_week", "Unseen,Sunday"],
      ["after", "After"],
      ["paid", "Paid"],
    ]);
  });

  test("a paid bill stands on the day it was paid", () => {
    const [paid] = billSections(
      [rent("2031-03-07", { status: "paid", paidOn: "2031-03-04" })],
      "2031-03-05",
    );
    expect(paid.rows[0].start).toBe("2031-03-04");
    expect(paid.total).toBe(422.5);
  });
});
