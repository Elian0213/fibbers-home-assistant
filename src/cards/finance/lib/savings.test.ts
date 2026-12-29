import { describe, expect, test } from "bun:test";

import type { SavingsAccount, TxItem, TxPageResult } from "../bank-api";

import {
  countedSavings,
  readSavings,
  savingsByMonth,
  savingsMoves,
  savingsTotals,
  reachesGoal,
  readMoves,
} from "./savings";

const ATTRS = {
  goal: 12000,
  goal_date: "2031-09-30",
  progress_pct: 140,
  needed_per_payday: 760,
  next_payday_amount: 900,
  paydays_left: 6,
  paydays_remaining: [
    { date: "2031-03-07", person: "Robin" },
    { date: "nope" },
  ],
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
      neededPerPayday: 760,
      nextPayday: 900,
    });
    expect(s.goal?.paydays).toEqual([{ date: "2031-03-07", person: "Robin" }]);
  });

  test("whether the balance was worked out from transfers", () => {
    const from = (balance_source?: string) =>
      readSavings("7450", { ...ATTRS, balance_source })?.fromTransfers;
    expect(from("transfers")).toBe(true);
    expect(from("bank")).toBe(false);
    expect(from()).toBe(false);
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

const OUTLOOK = {
  status: "almost",
  max_per_day: 66,
  keep_to: { per_day: 42.05, projected: 17196.45, difference: 5196.45 },
  pace: { per_day: 80, since: "payday", projected: 9000, difference: -3000 },
  usual: { per_day: 90, projected: 7000, difference: -5000 },
  plan: { per_day: 66.5, projected: 12000, difference: 0 },
  habits: {
    per_payday: 287.5,
    reached_on: "2032-06-21",
    made: 1,
    of: 2,
    periods: [
      { start: "2031-01-21", end: "2031-02-20", saved: 250, partial: false },
      { start: "2031-02-21", end: "2031-03-03", saved: 1000, partial: true },
    ],
  },
};
const outlookOf = (over: object) =>
  readSavings("7450", { ...ATTRS, outlook: { ...OUTLOOK, ...over } })?.goal
    ?.outlook;

describe("the outlook", () => {
  test("reads the pace, the usual day, the plan and the habits", () => {
    expect(outlookOf({})).toEqual({
      status: "almost",
      maxPerDay: 66,
      keepTo: OUTLOOK.keep_to,
      pace: OUTLOOK.pace as never,
      usual: OUTLOOK.usual,
      plan: OUTLOOK.plan,
      habits: {
        perPayday: 287.5,
        reachedOn: "2032-06-21",
        made: 1,
        of: 2,
        periods: [
          { start: "2031-01-21", saved: 250, partial: false },
          { start: "2031-02-21", saved: 1000, partial: true },
        ],
      },
    });
  });

  test("leaves out what isn't known yet", () => {
    expect(outlookOf({ pace: null, usual: null, habits: null })).toMatchObject({
      pace: null,
      usual: null,
      habits: null,
    });
    expect(
      outlookOf({ habits: { ...OUTLOOK.habits, reached_on: null } })?.habits
        ?.reachedOn,
    ).toBeNull();
  });

  test("an older bridge has no amount to keep to and no habits", () => {
    expect(outlookOf({ keep_to: undefined })?.keepTo).toBeNull();
    expect(outlookOf({ habits: undefined })?.habits).toBeNull();
  });

  test("reaches the goal in whole euros", () => {
    const ends = (difference: number) =>
      reachesGoal({ per_day: 1, projected: 1, difference });
    expect([0, 12, -0.4].map(ends)).toEqual([true, true, true]);
    expect([-0.6, -500].map(ends)).toEqual([false, false]);
  });

  test("without it, or with a status these cards don't know", () => {
    expect(readSavings("7450", ATTRS)?.goal?.outlook).toBeNull();
    expect(outlookOf({ status: "splendid" })).toBeNull();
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
    expect(all.map(({ moves: _, ...month }) => month)).toEqual([
      { month: "2031-02", in: 300, out: 50, kept: 250, timesOut: 1 },
      { month: "2031-01", in: 70, out: 0, kept: 70, timesOut: 0 },
    ]);
    expect(all[0].moves).toHaveLength(2);
    const cut = savingsMoves([page(moves, true)], counted);
    expect(cut.map((m) => m.id)).toEqual(["a", "b"]);
  });

  test("the sensor's months, newest first, without the empty ones", () => {
    const months = [
      { month: "2030-12", in: 0, out: 0 },
      { month: "2031-01", in: 70, out: 0, times_out: 0 },
      { month: "2031-02", in: 300, out: 50, times_out: 2 },
      { month: 3 },
    ];
    expect(savingsTotals(months)).toEqual([
      { month: "2031-02", in: 300, out: 50, kept: 250, timesOut: 2 },
      { month: "2031-01", in: 70, out: 0, kept: 70, timesOut: 0 },
    ]);
    expect(savingsTotals(undefined)).toEqual([]);
  });
});

describe("the next moves", () => {
  test("reads the bridge's, without what it can't show", () => {
    const joint = {
      date: "2031-03-16",
      amount: 10,
      to: "account",
      account: "Joint",
      entity: "sensor.joint_balance",
    };
    const moves = [
      { date: "2031-03-07", amount: 350, to: "savings", account: null },
      joint,
      { ...joint, to: "the moon" },
      { ...joint, date: null },
      "nonsense",
    ];
    expect(readMoves({ moves })).toEqual([
      {
        date: "2031-03-07",
        amount: 350,
        to: "savings",
        account: "",
        from: "",
      },
      {
        date: "2031-03-16",
        amount: 10,
        to: "account",
        account: "Joint",
        from: "",
      },
    ]);
    expect(readMoves({ moves: [{ ...joint, from: "Buffer" }] })[0].from).toBe(
      "Buffer",
    );
    expect(readMoves({})).toEqual([]);
  });
});
