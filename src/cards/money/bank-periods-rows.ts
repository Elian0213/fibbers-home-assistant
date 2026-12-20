/* ================================================================== *
 * bank-periods-rows — the pure side of fibbers-bank-periods: the count a
 * config asks for and `bank_periods` rows turned into table lines.
 * ================================================================== */
import type { BankPeriodRow } from "./bank-api";

/** One table line, newest first. */
export interface PeriodLine {
  start: string;
  days: number;
  income: number;
  fixed: number;
  variable: number;
  perDay: number;
  saved: number;
  /** The running period (the bridge sends it last). */
  running: boolean;
  /** Spent more per day than the daily budget the period started with. */
  overBudget: boolean;
}

/** The number of periods to ask for: 1 … 13, default 6. */
export const periodCount = (n: unknown): number => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v > 0 ? Math.min(13, v) : 6;
};

/** The periods as table lines, newest first; `dailyBudget` null skips the check. */
export function periodLines(
  periods: BankPeriodRow[],
  dailyBudget: number | null | undefined,
): PeriodLine[] {
  return periods
    .map((p, i) => ({
      start: p.start,
      days: p.days,
      income: p.income,
      fixed: p.fixed,
      variable: p.variable,
      perDay: p.per_day,
      saved: p.savings_net,
      running: i === periods.length - 1,
      overBudget:
        dailyBudget != null &&
        dailyBudget > 0 &&
        Math.round(p.per_day) > Math.round(dailyBudget),
    }))
    .reverse();
}
