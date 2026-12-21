import { describe, expect, test } from "bun:test";

import {
  accountFilter,
  goalKey,
  groupByDay,
  savingsChoices,
  txLimit,
  txTone,
} from "./accounts-model";
import type { BankAccount, BankAccountsResult, TxItem } from "./bank-api";

const acct = (
  key: string,
  type: string,
  extra: Partial<BankAccount> = {},
): BankAccount => ({
  key,
  name: key,
  number: `···${key.slice(-4)}`,
  type,
  balance: 100,
  currency: "EUR",
  linked: true,
  savings_goal: false,
  ...extra,
});

const result: BankAccountsResult = {
  banks: [
    {
      entry_id: "e",
      bank: "Voorbeeldbank",
      last_sync: null,
      accounts: [
        acct("checking_1234", "checking"),
        acct("checking_5678", "checking", { savings_goal: true }),
        acct("savings_9012", "savings"),
        acct("savings_3456", "savings", { linked: false, balance: null }),
      ],
    },
  ],
};

describe("accounts-model", () => {
  test("savings accounts plus the current goal account", () => {
    expect(savingsChoices(result).map((a) => a.key)).toEqual([
      "checking_5678",
      "savings_9012",
      "savings_3456",
    ]);
    expect(goalKey(result)).toBe("checking_5678");
  });

  test("the filter: all plus each checking account by number", () => {
    expect(accountFilter(result, "All")).toEqual([
      { value: "all", label: "All" },
      { value: "checking_1234", label: "···1234" },
      { value: "checking_5678", label: "···5678" },
    ]);
  });

  test("tones: own moves muted, money in, money out", () => {
    expect(txTone({ kind: "transfer", amount: -100 })).toBe("own");
    expect(txTone({ kind: "transfer", amount: 50 })).toBe("own");
    expect(txTone({ kind: "reimbursement", amount: 5 })).toBe("in");
    expect(txTone({ kind: "expense", amount: -5 })).toBe("out");
  });

  test("limit defaults to 20", () => {
    expect(txLimit(undefined)).toBe(20);
    expect(txLimit(5)).toBe(5);
    expect(txLimit(1000)).toBe(200);
  });
});

describe("groupByDay", () => {
  const tx = (
    date: string,
    amount: number,
    kind: TxItem["kind"] = "expense",
  ): TxItem => ({
    id: `${date}${amount}`,
    date,
    time: null,
    amount,
    currency: "EUR",
    title: "Corner Shop",
    counterparty: "Corner Shop",
    description: "",
    note: null,
    category: "other",
    category_label: "Other",
    category_source: "rule",
    kind,
    transfer_account: null,
    account: "Joint",
  });

  test("newest day first, spending summed positive", () => {
    const days = groupByDay([
      tx("2026-12-19", -12.5),
      tx("2026-12-20", -4),
      tx("2026-12-19", -7.5),
      tx("2026-12-19", 3, "reimbursement"),
      tx("2026-12-20", 2500, "income"),
    ]);
    expect(days.map((d) => d.date)).toEqual(["2026-12-20", "2026-12-19"]);
    expect(days[0].total).toBe(4);
    expect(days[0].items).toHaveLength(2);
    expect(days[1].total).toBe(20);
    expect(days[1].items).toHaveLength(3);
  });

  test("empty in, empty out", () => {
    expect(groupByDay([])).toEqual([]);
  });
});
