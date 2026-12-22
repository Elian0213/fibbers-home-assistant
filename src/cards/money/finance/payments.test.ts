import { describe, expect, test } from "bun:test";

import type { ReactiveController } from "lit";

import type { HomeAssistant } from "@/types/home-assistant";

import type { TxItem } from "../bank-api";
import {
  accountCall,
  byDay,
  byFilter,
  canChange,
  changeCategory,
  incomeSources,
  newestFirst,
  PaymentSearch,
  readTxItems,
  search,
} from "./payments";

const tx = (over: Partial<TxItem>): TxItem => ({
  id: "1",
  date: "2031-02-10",
  time: "10:00",
  amount: -12.34,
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
    expect(ids("12,34")).toEqual(["a"]);
    expect(ids("43.7")).toEqual(["b"]);
    expect(ids("−12")).toEqual(["a"]);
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
    expect(
      byDay(merged).map((d) => [d.date, ...d.payments.map((t) => t.id)]),
    ).toEqual([
      ["2031-02-11", "b"],
      ["2031-02-10", "c", "a"],
    ]);
  });

  test("a payment without a time comes after those of its day that have one", () => {
    const list = newestFirst([
      [
        tx({ id: "debit", date: "2031-02-10", time: null }),
        tx({ id: "morning", date: "2031-02-10", time: "08:05" }),
      ],
      [
        tx({ id: "before", date: "2031-02-09", time: "23:59" }),
        tx({ id: "evening", date: "2031-02-10", time: "21:40" }),
      ],
    ]);
    expect(
      byDay(list).map((d) => [d.date, ...d.payments.map((t) => t.id)]),
    ).toEqual([
      ["2031-02-10", "evening", "morning", "debit"],
      ["2031-02-09", "before"],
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
    const spec = changeCategory("en", tx({ id: "p1" }));
    expect(spec.title).toBe("What is Fresh Corner?");
    expect(spec.subtitle).toBe("−€12.34, Mon 10 Feb, Joint");
    expect(spec.params).toEqual({
      shop: "Fresh Corner",
      transaction_id: "p1",
      category: "groceries",
    });
  });

  test("the day and time it was made, and the day it was booked", () => {
    const subtitle = (over: Partial<TxItem>, hl = "en") =>
      changeCategory(hl, tx({ time: "14:32", ...over })).subtitle;
    expect(subtitle({ booked: "2031-02-11" })).toBe(
      "−€12.34, Mon 10 Feb, 14:32, Joint\nBooked Tue 11 Feb",
    );
    expect(subtitle({ booked: "2031-02-11" }, "nl")).toEndWith(
      "ma 10 feb, 14:32, Joint\nGeboekt di 11 feb",
    );
    expect(subtitle({ booked: "2031-02-10" })).toBe(
      "−€12.34, Mon 10 Feb, 14:32, Joint",
    );
    expect(subtitle({ booked: "2031-02-10", time: null })).toBe(
      "−€12.34, Mon 10 Feb, Joint",
    );
  });

  test("without a booking date the time may be another day's", () => {
    expect(changeCategory("en", tx({ time: "14:32" })).subtitle).toBe(
      "−€12.34, Mon 10 Feb, Joint",
    );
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

  test("one sender paying two people is one source", () => {
    expect(
      incomeSources([
        income({ id: "a", amount: 100 }),
        income({ id: "b", amount: 50, account: "Sam" }),
        income({ id: "c", amount: 25, account: "Sam" }),
      ]),
    ).toMatchObject([{ total: 175, accounts: ["Robin", "Sam"] }]);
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

describe("PaymentSearch", () => {
  const fuel = { title: "Fuel Stop", counterparty: "Fuel Stop" };
  const loaded = [tx({ id: "new" }), tx({ id: "b", ...fuel })];
  const old = tx({ id: "old", date: "2030-01-05" });
  const wait = (ms = 5) =>
    new Promise((done) => {
      setTimeout(done, ms);
    });

  // A card with only this search; `answer` stands in for the bridge.
  function card(entity: string, answer: (msg: any) => Promise<unknown>) {
    const asked: any[] = [];
    const controllers: ReactiveController[] = [];
    const update = () => controllers.forEach((c) => c.hostUpdate?.());
    const host = {
      hass: {
        states: {},
        services: { fibbers_bridge: { bank_query: {} } },
        connection: {
          sendMessagePromise: (msg: unknown) => {
            asked.push(msg);
            return answer(msg);
          },
        },
      } as unknown as HomeAssistant,
      addController: (c: ReactiveController) => controllers.push(c),
      removeController: () => {},
      requestUpdate: update,
      updateComplete: Promise.resolve(true),
    };
    const field = new PaymentSearch(host, () => [accountCall(entity)]);
    const ids = () => field.matches(loaded).map((x) => x.id);
    return { field, asked, ids };
  }

  test("finds in what is loaded at once, then what the bridge finds", async () => {
    const { field, asked, ids } = card("sensor.a_balance", async () => ({
      transactions: [loaded[0], old],
      has_more: false,
    }));
    expect(ids()).toEqual(["new", "b"]);
    field.look("fresh", 0);
    expect(ids()).toEqual(["new"]);
    await wait();
    expect(asked).toMatchObject([
      { entity_id: "sensor.a_balance", search: "fresh" },
    ]);
    expect(ids()).toEqual(["new", "old"]);
  });

  test("keeps the last answer while the next is on its way", async () => {
    const { field, ids } = card("sensor.b_balance", async ({ search: q }) =>
      q === "fresh"
        ? { transactions: [loaded[0], old], has_more: false }
        : new Promise(() => {}),
    );
    field.look("fresh", 0);
    await wait();
    field.look("fresh c", 0);
    await wait();
    expect(ids()).toEqual(["new", "old"]);
    field.restart();
    expect(ids()).toEqual(["new"]);
    field.look("", 0);
    expect(ids()).toEqual(["new", "b"]);
  });

  test("asks once, after the typing", async () => {
    const { field, asked } = card("sensor.c_balance", async () => ({
      transactions: [],
      has_more: false,
    }));
    field.look("fre");
    field.look("fresh", 1);
    await wait(20);
    expect(asked.map((m) => m.search)).toEqual(["fresh"]);
  });

  test("a bridge that can't search leaves what is loaded", async () => {
    const { field, ids } = card("sensor.d_balance", async () => {
      throw new Error("extra keys not allowed");
    });
    field.look("fuel", 0);
    await wait();
    expect(ids()).toEqual(["b"]);
  });
});
