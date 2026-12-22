/* ================================================================== *
 * spending — reads Fibbers Bridge's `spending_table` for the Past cards:
 * the months (or pay periods) with what was spent and saved in each, and
 * the categories of one month against their usual. Only reading and
 * ordering: every amount and every above/below flag is the bridge's own.
 * ================================================================== */
import type {
  SpendingRow,
  SpendingTableRequest,
  SpendingTableResult,
  UsualFlag,
} from "../bank-api";

/** What the Past cards show: calendar months or the household's pay periods. */
export type Basis = "month" | "period";

export const BASES: readonly Basis[] = ["month", "period"];

/** The table every Past card asks for, so they share one answer. */
export const spendingRequest = (
  basis: Basis = "month",
  count = 13,
): SpendingTableRequest =>
  basis === "period" ? { periods: count } : { months: count };

/** One column of the table. */
export interface SpendingMonth {
  /** "YYYY-MM", or the period's start date. */
  key: string;
  start: string;
  end: string;
  /** Still running: no flags, and not a usual month yet. */
  partial: boolean;
  spent: number;
  spentFlag: UsualFlag;
  /** What came in; null from a bridge that doesn't report it. */
  cameIn: number | null;
  cameInFlag: UsualFlag;
  /** Net into savings; negative when more came out than went in. */
  saved: number;
  savedFlag: UsualFlag;
  /** Came in, minus spent and saved; null from a bridge that doesn't report it. */
  left: number | null;
}

/** How many months fit beside each other on a phone. */
export const PHONE_MONTHS = 6;

/**
 * The first of the months a phone shows: the last six, or six from the
 * month at `index` when that is an older one.
 */
export const phoneStart = (count: number, index: number): number =>
  Math.max(0, Math.min(index, count - PHONE_MONTHS));

/**
 * Whether spent, saved and left are shares of what came in: not when more
 * went out than came in, or when money was taken out of savings.
 */
export const hasShares = (m: SpendingMonth): boolean =>
  !!m.cameIn && m.left != null && m.left >= 0 && m.saved >= 0;

/** How far an amount is from usual, in the whole euros both are shown in. */
export const fromUsual = (value: number, usual: number): number =>
  Math.round(value) - Math.round(usual);

/** One category in one month. */
export interface CategoryMonth {
  key: string;
  label: string;
  icon: string;
  value: number;
  flag: UsualFlag;
  /** Its usual month: the average of the complete columns. */
  average: number;
}

/** The columns, oldest first. */
export const readMonths = (r: SpendingTableResult): SpendingMonth[] =>
  r.columns.map((c, i) => ({
    key: c.key,
    start: c.start,
    end: c.end,
    partial: c.partial,
    spent: r.total.values[i] ?? 0,
    spentFlag: r.total.flags[i] ?? null,
    cameIn: r.income?.values[i] ?? null,
    cameInFlag: r.income?.flags[i] ?? null,
    saved: r.savings.values[i] ?? 0,
    savedFlag: r.savings.flags[i] ?? null,
    left: r.left?.values[i] ?? null,
  }));

/**
 * The index of the month to show: the selected one when the table has it,
 * else the last complete month (the running one has no usual to compare).
 */
export function monthIndex(months: SpendingMonth[], selected?: string): number {
  const i = selected ? months.findIndex((m) => m.key === selected) : -1;
  if (i >= 0) return i;
  const lastComplete = months.map((m) => !m.partial).lastIndexOf(true);
  return lastComplete >= 0 ? lastComplete : months.length - 1;
}

const categoryMonth = (row: SpendingRow, i: number): CategoryMonth => ({
  key: row.category,
  label: row.label,
  icon: row.icon,
  value: row.values[i] ?? 0,
  flag: row.flags[i] ?? null,
  average: row.average,
});

/** The categories with spending in column `i`, largest first. */
export const categoriesIn = (
  r: SpendingTableResult,
  i: number,
): CategoryMonth[] =>
  r.rows
    .map((row) => categoryMonth(row, i))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);

/** The categories the bridge flags in column `i`: above usual first. */
export const standouts = (r: SpendingTableResult, i: number): CategoryMonth[] =>
  categoriesIn(r, i)
    .filter((c) => c.flag === "above" || c.flag === "below")
    .sort((a, b) => Number(a.flag === "below") - Number(b.flag === "below"));

/** One category in every column, oldest first; empty when it is unknown. */
export function categoryMonths(
  r: SpendingTableResult,
  key: string,
): CategoryMonth[] {
  const row = r.rows.find((x) => x.category === key);
  return row ? r.columns.map((_, i) => categoryMonth(row, i)) : [];
}
