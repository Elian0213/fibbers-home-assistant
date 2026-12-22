import { describe, expect, test } from "bun:test";

import type { SavingsAccount, TxItem, TxPageResult } from "../bank-api";

import {
  countedSavings,
  readSavings,
  savingsByMonth,
  savingsMoves,
  savingsTotals,
} from "./savings";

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

const pot = (id: string, name: string, linked: boolean): SavingsAccount => ({
  id,
  name,
  number: "···1",
  linked,
  renamed: false,
});
const POTS = [
  pot("main", "Rainy day", true),
  pot("trip", "Trip pot", false),
  pot("other", "Old pot", false),
];

const move = (id: string, date: string, amount: number, over = {}): TxItem =>
  ({
    id,
    date,
    time: null,
    amount,
    title: "Trip pot",
    counterparty: "Trip pot",
    kind: "transfer",
    transfer_account: "Trip pot",
    account: "Joint",
    ...over,
  }) as TxItem;
const page = (transactions: TxItem[], has_more = false): TxPageResult => ({
  transactions,
  has_more,
});

describe("money into and out of savings", () => {
  const counted = countedSavings(POTS, "trip");

  test("counts the linked accounts and the goal's, as the balance does", () => {
    expect(counted.map((a) => a.id)).toEqual(["main", "trip"]);
    expect(countedSavings(POTS, undefined).map((a) => a.id)).toEqual(["main"]);
  });

  test("into savings is positive, each move once", () => {
    const joint = page([
      move("a", "2031-02-26", -300),
      move("b", "2031-02-10", 50),
      // To an account that isn't in the savings balance, and to a linked one:
      // that account's own side counts.
      move("c", "2031-02-09", -10, { transfer_account: "Old pot" }),
      move("d", "2031-02-08", -200, { transfer_account: "Rainy day" }),
    ]);
    const main = page([
      move("d2", "2031-02-08", 200, {
        account: "Rainy day",
        counterparty: "Joint",
        transfer_account: "Joint",
      }),
      move("e", "2031-01-01", 4, {
        account: "Rainy day",
        counterparty: "Interest",
        kind: "income",
        transfer_account: null,
      }),
    ]);
    // The joint account through a second bank.
    expect(savingsMoves([joint, main, joint], counted)).toMatchObject([
      { date: "2031-02-26", amount: 300, other: "Joint", savings: "Trip pot" },
      { date: "2031-02-10", amount: -50, other: "Joint", savings: "Trip pot" },
      { date: "2031-02-08", amount: 200, other: "Joint", savings: "Rainy day" },
      {
        date: "2031-01-01",
        amount: 4,
        other: "Interest",
        savings: "Rainy day",
      },
    ]);
  });

  test("a month's total, without a month that isn't there in full", () => {
    const moves = [
      move("a", "2031-02-26", -300),
      move("b", "2031-02-10", 50),
      move("c", "2031-01-20", -70),
    ];
    const all = savingsByMonth(savingsMoves([page(moves)], counted));
    expect(all.map(({ month, in: i, out }) => [month, i, out])).toEqual([
      ["2031-02", 300, 50],
      ["2031-01", 70, 0],
    ]);
    const cut = savingsMoves([page(moves, true)], counted);
    expect(cut.map((m) => m.id)).toEqual(["a", "b"]);
  });

  test("the sensor's months, newest first, without the empty ones", () => {
    const months = [
      { month: "2030-12", in: 0, out: 0 },
      { month: "2031-01", in: 70, out: 0 },
      { month: "2031-02", in: 300, out: 50 },
      { month: 3 },
    ];
    expect(savingsTotals(months)).toEqual([
      { month: "2031-02", in: 300, out: 50 },
      { month: "2031-01", in: 70, out: 0 },
    ]);
    expect(savingsTotals(undefined)).toEqual([]);
  });
});
