import { describe, expect, test } from "bun:test";

import type { FlowItem } from "../bank-api";
import {
  flowAmount,
  flowDetail,
  flowLabel,
  flowTitle,
  flowTone,
  flowWhere,
} from "./flows";

const item = (over: Partial<FlowItem>): FlowItem => ({
  id: "a",
  date: "2031-02-27",
  time: "09:30",
  booked: "2031-02-27",
  amount: -52.1,
  currency: "EUR",
  title: "Fresh Corner",
  counterparty: "Fresh Corner",
  description: "",
  note: null,
  detail: null,
  method: null,
  category: "boodschappen",
  category_label: "Groceries",
  category_source: "rule",
  kind: "expense",
  income: null,
  transfer_account: null,
  account: "Joint",
  flow: "out",
  question: null,
  ...over,
});
const income = (over: Partial<FlowItem>) =>
  item({
    flow: "in",
    kind: "income",
    amount: 87,
    category: null,
    category_label: null,
    ...over,
  });
const move = (over: Partial<FlowItem>) =>
  item({
    flow: "moved",
    kind: "transfer",
    amount: 200,
    title: "Joint",
    category: null,
    category_label: null,
    account: "Robin",
    from: "Robin",
    to: "Joint",
    savings: null,
    count: 1,
    ...over,
  });
const saved = move({ from: "Joint", to: "Trip pot", savings: "in" });

describe("a row of the money list", () => {
  test("the title of a payment and of a move", () => {
    expect(flowTitle("en", item({}))).toBe("Fresh Corner");
    expect(flowTitle("en", move({}))).toBe("Robin to Joint");
    expect(flowTitle("en", saved)).toBe("To savings");
    expect(flowTitle("en", move({ savings: "out" }))).toBe("From savings");
    // Without both names it's what the payment is called.
    expect(flowTitle("en", move({ from: null }))).toBe("Joint");
  });

  test("the bank's words, else how it was paid, else nothing", () => {
    expect(
      flowDetail("en", item({ detail: "Order 88", method: "debit" })),
    ).toBe("Order 88");
    expect(flowDetail("en", item({ method: "card" }))).toBe("Card payment");
    expect(flowDetail("nl", item({ method: "debit" }))).toBe("Incasso");
    expect(flowDetail("en", item({}))).toBe("");
  });

  test("a move to savings names the account, small ones how many", () => {
    expect(flowDetail("en", { ...saved, detail: "monthly" })).toBe(
      "Trip pot, monthly",
    );
    expect(flowDetail("en", { ...saved, count: 3, detail: "Afronding" })).toBe(
      "Trip pot, Afronding, 3 times",
    );
    expect(flowDetail("en", move({ savings: "out", from: "Trip pot" }))).toBe(
      "Trip pot",
    );
  });

  test("the label says what it is", () => {
    const label = (i: FlowItem) => flowLabel("en", i).text;
    expect(label(item({}))).toBe("Groceries");
    expect(label(income({ income: "salary" }))).toBe("Salary");
    expect(label(income({ income: "allowance" }))).toBe("Allowance");
    expect(label(income({ income: "extra" }))).toBe("Extra income");
    expect(label(income({ kind: "reimbursement" }))).toBe("Paid back");
    expect(label(move({}))).toBe("Transfer");
    expect(label(saved)).toBe("Savings");
  });

  test("a sign and a colour, and none for a move", () => {
    const shown = (i: FlowItem) => [flowAmount("en", i), flowTone(i)];
    expect(shown(item({}))).toEqual(["\u2212€52.10", "text-red"]);
    // A refund is money back.
    expect(shown(item({ amount: 24.95 }))).toEqual(["+€24.95", "text-accent"]);
    expect(shown(income({}))).toEqual(["+€87.00", "text-accent"]);
    expect(shown(move({}))).toEqual(["€200.00", "text-ink"]);
    expect(shown(saved)).toEqual(["€200.00", "text-blueink"]);
  });

  test("the account and the time; a move has its accounts in the title", () => {
    expect(flowWhere(item({}))).toBe("Joint, 09:30");
    expect(flowWhere(item({ time: null }))).toBe("Joint");
    expect(flowWhere(move({}))).toBe("09:30");
    expect(flowWhere({ ...saved, account: "Joint" })).toBe("Joint, 09:30");
  });
});
