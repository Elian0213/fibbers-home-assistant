import { describe, expect, test } from "bun:test";

import type { TxItem } from "../bank-api";
import {
  byFilter,
  canChange,
  changeCategory,
  firstOfDay,
  incomeSources,
  newestFirst,
  readTxItems,
  search,
} from "./payments";

const tx = (over: Partial<TxItem>): TxItem => ({
  id: "1",
  date: "2031-02-10",
  time: "10:00",
  amount: -11.36,
  currency: "EUR",
  title: "Fresh Corner",
  counterparty: "Fresh Corner",
  description: "",
  note: null,
  category: "groceries",
  category_label: "Groceries",
  category_source: "rule",
  kind: "expense",
  transfer_account: null,
  account: "Joint",
  ...over,
});

describe("byFilter", () => {
  const txs = [
    tx({ id: "a" }),
    tx({ id: "b", kind: "income", amount: 2400 }),
    tx({ id: "c", kind: "reimbursement", amount: 5 }),
    tx({ id: "d", kind: "transfer", amount: -300 }),
  ];
  const ids = (f: Parameters<typeof byFilter>[1]) =>
    byFilter(txs, f).map((t) => t.id);

  test("out, in and transfers by the bridge's kind", () => {
    expect(ids("all")).toEqual(["a", "b", "c", "d"]);
    expect(ids("out")).toEqual(["a"]);
    expect(ids("in")).toEqual(["b", "c"]);
    expect(ids("transfers")).toEqual(["d"]);
  });
});

describe("search", () => {
  const txs = [
    tx({ id: "a" }),
    tx({
      id: "b",
      title: "Fuel Stop",
      counterparty: "Fuel Stop",
      category_label: "Transport",
      amount: -43.75,
    }),
  ];
  const ids = (q: string) => search(txs, q).map((t) => t.id);

  test("by name, category or amount as typed", () => {
    expect(ids("")).toEqual(["a", "b"]);
    expect(ids("fresh")).toEqual(["a"]);
    expect(ids("TRANSPORT")).toEqual(["b"]);
    expect(ids("11,36")).toEqual(["a"]);
    expect(ids("43.7")).toEqual(["b"]);
    expect(ids("−11")).toEqual(["a"]);
  });
});

describe("lists", () => {
  test("several accounts newest first, by day and time", () => {
    const merged = newestFirst([
      [tx({ id: "a", date: "2031-02-10", time: "09:00" })],
      [
        tx({ id: "b", date: "2031-02-11", time: null }),
        tx({ id: "c", date: "2031-02-10", time: "18:00" }),
      ],
    ]);
    expect(merged.map((t) => t.id)).toEqual(["b", "c", "a"]);
    expect(merged.map((_, i) => firstOfDay(merged, i))).toEqual([
      true,
      true,
      false,
    ]);
  });

  test("the sensor attribute, malformed items dropped", () => {
    const items = readTxItems([
      tx({ id: "a", title: "" }),
      { id: "b", date: "soon", amount: 1, kind: "expense" },
      { ...tx({ id: "c" }), kind: "gift" },
      null,
    ]);
    expect(items.map((t) => t.id)).toEqual(["a"]);
    expect(items[0].title).toBe("Fresh Corner");
    expect(readTxItems("none")).toEqual([]);
  });
});

describe("changing a category", () => {
  const admin = { user: { is_admin: true } };

  test("money out, by an admin", () => {
    expect(canChange(admin, tx({}))).toBe(true);
    expect(canChange(admin, tx({ kind: "income" }))).toBe(false);
    expect(canChange({ user: { is_admin: false } }, tx({}))).toBe(false);
    expect(canChange(undefined, tx({}))).toBe(false);
  });

  test("the dialog gets the payment and its shop", () => {
    expect(changeCategory(undefined, tx({ id: "p1" })).params).toEqual({
      shop: "Fresh Corner",
      transaction_id: "p1",
      date: "2031-02-10",
      account: "Joint",
      amount: -11.36,
      category: "groceries",
    });
  });
});

describe("newestFirst", () => {
  test("an account linked through two banks shows each payment once", () => {
    const a = tx({ id: "a" });
    const list = newestFirst([[a, tx({ id: "b" })], [{ ...a }]]);
    expect(list.map((x) => x.id)).toEqual(["a", "b"]);
  });

  test("equal payments with their own id both stay", () => {
    const rent = { date: "2031-02-05", amount: -400, title: "Rent" };
    expect(
      newestFirst([[tx({ id: "a", ...rent }), tx({ id: "b", ...rent })]]),
    ).toHaveLength(2);
  });
});

describe("incomeSources", () => {
  const income = (over: Partial<TxItem>): TxItem =>
    tx({ kind: "income", account: "Robin", ...over });

  test("adds up a sender's payments, largest first", () => {
    const sources = incomeSources([
      income({ id: "a", amount: 100, counterparty: "Tax Office" }),
      income({ id: "b", amount: 2400, counterparty: "Northwind Ltd" }),
      income({ id: "c", amount: 600, counterparty: "NORTHWIND LTD" }),
    ]);
    expect(sources.map((s) => [s.name, s.total, s.payments.length])).toEqual([
      ["Northwind Ltd", 3000, 2],
      ["Tax Office", 100, 1],
    ]);
  });

  test("one sender paying two people is two sources", () => {
    expect(
      incomeSources([
        income({ id: "a", amount: 100 }),
        income({ id: "b", amount: 50, account: "Sam" }),
      ]).map((s) => s.account),
    ).toEqual(["Robin", "Sam"]);
  });

  test("leaves out refunds, transfers and spending", () => {
    expect(
      incomeSources([
        tx({ id: "a" }),
        tx({ id: "b", kind: "reimbursement", amount: 5 }),
        tx({ id: "c", kind: "transfer", amount: 300 }),
      ]),
    ).toEqual([]);
  });
});
