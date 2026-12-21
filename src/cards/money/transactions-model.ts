/* ================================================================== *
 * transactions-model — the recent transactions of one bank account for
 * fibbers-transactions, from fibbers-bridge: the `recent_transactions`
 * attribute of each account's balance sensor (newest first) and the
 * `fibbers_bridge/transactions` websocket command that pages further back.
 * Pure helpers: parse, filter by kind, search, sort, group by day, net.
 * A malformed item is dropped instead of breaking the card.
 * ================================================================== */

export type TxKind = "expense" | "income" | "transfer";

/** One transaction, amounts signed (negative = money out). */
export interface Tx {
  id: string;
  /** "YYYY-MM-DD". */
  date: string;
  amount: number;
  currency: string;
  description: string;
  counterparty: string;
  category: string;
  kind: TxKind;
  /** The own account on the other side of a transfer, e.g. "Joint". */
  transferAccount: string | null;
  pending: boolean;
  /** The id is the bridge's (not made up here), so it can page with `before`. */
  fromBridge: boolean;
}

/** The websocket command's reply. */
export interface TxPage {
  transactions: Tx[];
  hasMore: boolean;
}

export type TxFilter = "all" | TxKind;
export type TxSortKey = "date" | "amount";
export type TxSortDir = "asc" | "desc";

/** The websocket command that pages through older transactions. */
export const TX_COMMAND = "fibbers_bridge/transactions";

type Obj = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

const KINDS = new Set<TxKind>(["expense", "income", "transfer"]);

/** One item as the bridge sends it, or null when it has no date or amount. */
export function readTx(v: unknown, index = 0): Tx | null {
  const t = v && typeof v === "object" ? (v as Obj) : null;
  const amount = Number(t?.amount);
  if (!t || !/^\d{4}-\d{2}-\d{2}/.test(str(t.date)) || !Number.isFinite(amount))
    return null;
  const hasId = t.id != null && t.id !== "";
  let kind = str(t.kind) as TxKind;
  if (!KINDS.has(kind)) kind = amount < 0 ? "expense" : "income";
  return {
    id: hasId ? String(t.id) : `${str(t.date)}-${index}`,
    date: str(t.date).slice(0, 10),
    amount,
    currency: str(t.currency) || "EUR",
    description: str(t.description) || str(t.counterparty) || str(t.shop),
    counterparty: str(t.counterparty),
    category: str(t.category),
    kind,
    transferAccount: str(t.transfer_account) || null,
    pending: t.pending === true,
    fromBridge: hasId,
  };
}

/** A list of items; anything malformed is dropped. */
export const readTransactions = (raw: unknown): Tx[] =>
  Array.isArray(raw)
    ? raw.map((v, i) => readTx(v, i)).filter((x): x is Tx => x != null)
    : [];

/** The command's reply as a page; an odd reply is an empty last page. */
export function readPage(raw: unknown): TxPage {
  const r = raw && typeof raw === "object" ? (raw as Obj) : {};
  return {
    transactions: readTransactions(r.transactions),
    hasMore: r.has_more === true,
  };
}

/** `older` after `newer`, without the ones already in `newer`. */
export function appendPage(newer: Tx[], older: Tx[]): Tx[] {
  const seen = new Set(newer.map((t) => t.id));
  return [...newer, ...older.filter((t) => !seen.has(t.id))];
}

/** Only the transactions of one kind, or all of them. */
export const byKind = (txs: Tx[], filter: TxFilter): Tx[] =>
  filter === "all" ? txs : txs.filter((t) => t.kind === filter);

// "€ 12,50" / "-12.5" → "12.50"-style digits; null when the query isn't a number.
function amountQuery(q: string): string | null {
  const n = q.replace(/[€\s+\-−]/g, "").replace(",", ".");
  return /^\d+(\.\d{0,2})?$/.test(n) ? n : null;
}

/**
 * The transactions matching `query`: in the description, counterparty,
 * category or transfer account (case-insensitive), or, for a number like
 * "12,50" or "12.5", an amount starting with it.
 */
export function search(txs: Tx[], query: string): Tx[] {
  const q = query.trim().toLowerCase();
  if (!q) return txs;
  const num = amountQuery(q);
  return txs.filter((t) => {
    if (num != null && Math.abs(t.amount).toFixed(2).startsWith(num))
      return true;
    return [t.description, t.counterparty, t.category, t.transferAccount ?? ""]
      .join("\n")
      .toLowerCase()
      .includes(q);
  });
}

/** Sorted by date (newest first for desc) or by signed amount; stable. */
export function sortTx(txs: Tx[], key: TxSortKey, dir: TxSortDir): Tx[] {
  const sign = dir === "asc" ? 1 : -1;
  return txs
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      const d =
        key === "date"
          ? a.t.date.localeCompare(b.t.date)
          : a.t.amount - b.t.amount;
      // Same day or amount: keep the bridge's newest-first order.
      return d !== 0 ? sign * d : a.i - b.i;
    })
    .map(({ t }) => t);
}

/** The sum of the amounts, to the cent. */
export const net = (txs: Tx[]): number =>
  Math.round(txs.reduce((a, t) => a + t.amount, 0) * 100) / 100;

/** What was spent: the expenses as a positive amount, to the cent. */
export const spent = (txs: Tx[]): number =>
  Math.round(
    txs.reduce((a, t) => a + (t.kind === "expense" ? -t.amount : 0), 0) * 100,
  ) / 100;

/** The transactions per day, in the order they come, with each day's spend. */
export function groupByDay(
  txs: Tx[],
): { date: string; txs: Tx[]; spent: number }[] {
  const days: { date: string; txs: Tx[] }[] = [];
  txs.forEach((t) => {
    const last = days[days.length - 1];
    if (last && last.date === t.date) last.txs.push(t);
    else days.push({ date: t.date, txs: [t] });
  });
  return days.map((d) => ({ ...d, spent: spent(d.txs) }));
}
