/* Unit tests for the transactions model of fibbers-transactions. */
import { describe, expect, test } from "bun:test";

import {
  appendPage,
  byKind,
  groupByDay,
  net,
  readPage,
  readTransactions,
  search,
  sortTx,
  spent,
} from "./transactions-model";

// A salary day on the joint account, newest first, as the bridge sends it.
const RAW = [
  {
    id: "t5",
    date: "2026-12-21",
    amount: -12.5,
    currency: "EUR",
    description: "Albert Heijn 1234",
    counterparty: "Albert Heijn",
    category: "Boodschappen",
    kind: "expense",
    transfer_account: null,
    pending: true,
  },
  {
    id: "t4",
    date: "2026-12-21",
    amount: -3000,
    description: "To savings account",
    counterparty: "Savings account",
    category: "",
    kind: "transfer",
    transfer_account: "Savings account",
  },
  {
    id: "t3",
    date: "2026-12-20",
    amount: 3000,
    description: "From Person A",
    counterparty: "Person A",
    kind: "transfer",
    transfer_account: "Person A",
  },
  {
    id: "t2",
    date: "2026-12-20",
    amount: -45.2,
    description: "Shell",
    category: "Vervoer",
    kind: "expense",
  },
  { id: "t1", date: "2026-12-19", amount: 100, description: "Teruggave" },
  { date: "nope", amount: 1 },
  { id: "x", date: "2026-12-19", amount: "abc" },
];

const txs = readTransactions(RAW);

describe("readTransactions", () => {
  test("keeps valid items, drops malformed ones, fills the defaults", () => {
    expect(txs.map((t) => t.id)).toEqual(["t5", "t4", "t3", "t2", "t1"]);
    expect(txs[0].pending).toBe(true);
    expect(txs[1].transferAccount).toBe("Savings account");
    expect(txs[3].currency).toBe("EUR");
    // No kind: the sign decides.
    expect(txs[4].kind).toBe("income");
    // Only bridge ids can page with `before`; made-up ones can't.
    expect(txs[0].fromBridge).toBe(true);
    expect(
      readTransactions([{ date: "2026-12-19", amount: 1 }])[0],
    ).toMatchObject({
      id: "2026-12-19-0",
      fromBridge: false,
    });
    expect(readTransactions(undefined)).toEqual([]);
  });

  test("a page: the items and has_more; an odd reply is an empty last page", () => {
    expect(readPage({ transactions: RAW, has_more: true }).hasMore).toBe(true);
    expect(readPage(null)).toEqual({ transactions: [], hasMore: false });
  });

  test("appendPage skips what is already there", () => {
    const more = appendPage(txs.slice(0, 2), txs.slice(1));
    expect(more.map((t) => t.id)).toEqual(["t5", "t4", "t3", "t2", "t1"]);
  });
});

describe("filter and search", () => {
  test("by kind", () => {
    expect(byKind(txs, "transfer").map((t) => t.id)).toEqual(["t4", "t3"]);
    expect(byKind(txs, "all")).toHaveLength(5);
  });

  test("text in description, counterparty, category or transfer account", () => {
    expect(search(txs, "albert").map((t) => t.id)).toEqual(["t5"]);
    expect(search(txs, "vervoer").map((t) => t.id)).toEqual(["t2"]);
    expect(search(txs, "savings").map((t) => t.id)).toEqual(["t4"]);
    expect(search(txs, "  ")).toHaveLength(5);
  });

  test("amounts with a comma or a point, signs and euro ignored", () => {
    expect(search(txs, "12,50").map((t) => t.id)).toEqual(["t5"]);
    expect(search(txs, "12.5").map((t) => t.id)).toEqual(["t5"]);
    expect(search(txs, "€ 45,2").map((t) => t.id)).toEqual(["t2"]);
    expect(search(txs, "-3000").map((t) => t.id)).toEqual(["t4", "t3"]);
  });
});

describe("sort, net and days", () => {
  test("date: newest first keeps the bridge order within a day", () => {
    expect(sortTx(txs, "date", "desc").map((t) => t.id)).toEqual([
      "t5",
      "t4",
      "t3",
      "t2",
      "t1",
    ]);
    expect(sortTx(txs, "date", "asc").map((t) => t.id)).toEqual([
      "t1",
      "t3",
      "t2",
      "t5",
      "t4",
    ]);
  });

  test("amount: signed, largest first for desc", () => {
    expect(sortTx(txs, "amount", "desc").map((t) => t.id)).toEqual([
      "t3",
      "t1",
      "t5",
      "t2",
      "t4",
    ]);
  });

  test("net sums everything; spent only the expenses", () => {
    expect(net(txs)).toBe(42.3);
    expect(spent(txs)).toBe(57.7);
  });

  test("groupByDay keeps the order and totals each day's spend", () => {
    const days = groupByDay(txs);
    expect(days.map((d) => [d.date, d.txs.length, d.spent])).toEqual([
      ["2026-12-21", 2, 12.5],
      ["2026-12-20", 2, 45.2],
      ["2026-12-19", 1, 0],
    ]);
  });
});
