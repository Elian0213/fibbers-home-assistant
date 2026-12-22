/* ================================================================== *
 * payments — reading and sifting payments (the bridge's transaction
 * items) for the payments dialog and fibbers-transactions: the kind
 * filters, the search box, several accounts as one list and the items a
 * balance sensor carries in `recent_transactions`.
 * ================================================================== */
import { t } from "@shared/i18n";

import type { TxItem, TxKind } from "../bank-api";
import { isDay, list, obj, str } from "./attrs";
import type { DialogSpec } from "./dialog";

/**
 * The bridge's catch-all category: payments no rule has a category for
 * (fibbers-bridge finance/rules.py, FALLBACK_CATEGORY).
 */
export const CATCH_ALL = "overig";

/** The filter chips: everything, money out, money in, moves between own accounts. */
export const PAYMENT_FILTERS = ["all", "out", "in", "transfers"] as const;

export type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

const KINDS: Record<Exclude<PaymentFilter, "all">, TxKind[]> = {
  out: ["expense"],
  in: ["income", "reimbursement"],
  transfers: ["transfer"],
};

const ALL_KINDS: TxKind[] = ["expense", "income", "reimbursement", "transfer"];

/** The payments a filter chip keeps. */
export const byFilter = (txs: TxItem[], f: PaymentFilter): TxItem[] =>
  f === "all" ? txs : txs.filter((tx) => KINDS[f].includes(tx.kind));

/** The payments of one kind. */
export const byKind = (txs: TxItem[], kind: TxKind): TxItem[] =>
  txs.filter((tx) => tx.kind === kind);

/**
 * The payments matching a search: the words in the name, the shop or the
 * category, or the amount as typed ("11.36", "11,36" or "11").
 */
export function search(txs: TxItem[], query: string): TxItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return txs;
  const amount = q.replace(",", ".").replace(/^[−-]/, "");
  return txs.filter(
    (tx) =>
      [tx.title, tx.counterparty, tx.category_label ?? ""].some((s) =>
        s.toLowerCase().includes(q),
      ) || Math.abs(tx.amount).toFixed(2).startsWith(amount),
  );
}

const when = (tx: TxItem): string => `${tx.date} ${tx.time ?? ""}`;

/**
 * Several lists of payments as one, newest first. An account linked through
 * two banks sends its payments twice, with the same id: each shows once.
 */
export const newestFirst = (lists: TxItem[][]): TxItem[] => [
  ...new Map(
    lists
      .flat()
      .sort((a, b) => when(b).localeCompare(when(a)))
      .map((tx) => [`${tx.account} ${tx.id}`, tx]),
  ).values(),
];

/** Whether a payment is the first of its day in a newest-first list. */
export const firstOfDay = (txs: TxItem[], i: number): boolean =>
  i === 0 || txs[i - 1].date !== txs[i].date;

/** One sender of money that came in, with what it paid into one account. */
export interface IncomeSource {
  name: string;
  account: string;
  total: number;
  payments: TxItem[];
}

/**
 * What came in, per sender and account, largest first: salary and extra
 * income, as the "Came in" figure counts it, so no refunds or transfers.
 */
export function incomeSources(txs: TxItem[]): IncomeSource[] {
  const sources = new Map<string, IncomeSource>();
  byKind(txs, "income").forEach((tx) => {
    const name = tx.counterparty || tx.title;
    const key = `${tx.account} ${name.toLowerCase()}`;
    const source = sources.get(key) ?? {
      name,
      account: tx.account,
      total: 0,
      payments: [],
    };
    source.total += tx.amount;
    source.payments.push(tx);
    sources.set(key, source);
  });
  return [...sources.values()].sort((a, b) => b.total - a.total);
}

function readTx(v: unknown): TxItem | null {
  const o = obj(v);
  if (!o || !str(o.id) || !isDay(o.date) || typeof o.amount !== "number")
    return null;
  const kind = ALL_KINDS.find((k) => k === o.kind);
  if (!kind) return null;
  return {
    ...(o as unknown as TxItem),
    title: str(o.title) || str(o.counterparty),
    category_label: str(o.category_label) || null,
    kind,
  };
}

/** A balance sensor's `recent_transactions`, malformed items dropped. */
export const readTxItems = (v: unknown): TxItem[] => list(v, readTx);

/** Whether a payment's category can be changed here: money out, by an admin. */
export const canChange = (
  hass: { user?: { is_admin?: boolean } } | undefined,
  tx: TxItem,
): boolean => !!hass?.user?.is_admin && tx.kind === "expense";

/** The change-category dialog for one payment. */
export const changeCategory = (hl: unknown, tx: TxItem): DialogSpec => ({
  title: t(hl, "money.change.title"),
  subtitle: tx.category_label
    ? t(hl, "money.change.now", { category: tx.category_label })
    : undefined,
  params: {
    shop: tx.counterparty || tx.title,
    transaction_id: tx.id,
    date: tx.date,
    account: tx.account,
    amount: tx.amount,
    category: tx.category,
  },
});
