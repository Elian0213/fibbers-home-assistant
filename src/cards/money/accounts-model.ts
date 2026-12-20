/* ================================================================== *
 * accounts-model — the pure side of fibbers-accounts: which accounts can be the
 * savings-goal account, the account filter's choices, how a transaction's
 * amount is toned, and transactions grouped per day.
 * ================================================================== */
import type {
  BankAccount,
  BankAccountsResult,
  BankTransaction,
} from "./bank-api";

/** Every account of every bank, in order. */
export const allAccounts = (r: BankAccountsResult): BankAccount[] =>
  r.banks.flatMap((b) => b.accounts);

/** Savings accounts (linked or only seen in transfers), plus the current goal account. */
export const savingsChoices = (r: BankAccountsResult): BankAccount[] =>
  allAccounts(r).filter((a) => a.type === "savings" || a.savings_goal);

/** The key of the savings-goal account, or "" when none is set. */
export const goalKey = (r: BankAccountsResult): string =>
  allAccounts(r).find((a) => a.savings_goal)?.key ?? "";

/** The filter: "all" plus each checking account, labelled by its masked number. */
export const accountFilter = (
  r: BankAccountsResult,
  allLabel: string,
): { value: string; label: string }[] => [
  { value: "all", label: allLabel },
  ...allAccounts(r)
    .filter((a) => a.type === "checking")
    .map((a) => ({ value: a.key, label: a.number || a.name })),
];

export type TxTone = "own" | "in" | "out";

/** Moves to own or savings accounts read muted, money in green, money out plain. */
export const txTone = (
  tx: Pick<BankTransaction, "kind" | "amount">,
): TxTone => {
  if (tx.kind === "savings" || tx.kind === "own") return "own";
  return tx.amount > 0 ? "in" : "out";
};

/** How many transactions to ask for: the config's, else 20 (at most 200). */
export const txLimit = (n: unknown): number => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 ? Math.min(200, v) : 20;
};

export interface TransactionDay {
  date: string;
  /** What was spent that day, positive; refunds and income don't count. */
  total: number;
  items: BankTransaction[];
}

/** Transactions per day, newest day first, each day's items in their given order. */
export function groupByDay(transactions: BankTransaction[]): TransactionDay[] {
  const days = new Map<string, TransactionDay>();
  transactions.forEach((tx) => {
    const date = tx.date.slice(0, 10);
    let day = days.get(date);
    if (!day) {
      day = { date, total: 0, items: [] };
      days.set(date, day);
    }
    day.items.push(tx);
    if (tx.kind === "spend") day.total += Math.abs(tx.amount);
  });
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}
