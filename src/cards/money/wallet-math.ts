/* ================================================================== *
 * wallet-math — pure helpers of fibbers-wallet: the bridge's own today, the
 * week query's range and the Mon–Sun bars.
 * ================================================================== */
import type { BankPeriodInfo, BankQueryRow, WalletWeek } from "./bank-api";
import { addDays } from "./bank-format";

/** Today as the bridge counts it: the period's start plus `day - 1`. */
export const bridgeToday = (p: Pick<BankPeriodInfo, "start" | "day">): string =>
  addDays(p.start, p.day - 1);

/** The range of this week's day query: Monday through today (never past Sunday). */
export function weekRange(
  week: Pick<WalletWeek, "week_start" | "week_end">,
  today: string,
): { start: string; end: string } {
  return {
    start: week.week_start,
    end: today < week.week_end ? today : week.week_end,
  };
}

/** One day of the Mon–Sun chart. */
export interface DayBar {
  date: string;
  /** Spent that day; refunds lower it, never below 0. */
  total: number;
  today: boolean;
  future: boolean;
  /** Before this pay period started, or from the next payday on. */
  outside: boolean;
}

/** Seven bars from `weekStart`, totals taken from `group_by: ["day"]` rows. */
export function weekBars(
  rows: BankQueryRow[],
  weekStart: string,
  today: string,
  period: Pick<BankPeriodInfo, "start" | "next_payday">,
): DayBar[] {
  const byDay = new Map<string, number>();
  rows.forEach((r) => {
    if (r.key.day) byDay.set(r.key.day, (byDay.get(r.key.day) ?? 0) + r.total);
  });
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return {
      date,
      total: Math.max(0, byDay.get(date) ?? 0),
      today: date === today,
      future: date > today,
      outside: date < period.start || date >= period.next_payday,
    };
  });
}

/** The top of the chart's scale: the tallest bar or the budget line, at least 1. */
export const barTop = (bars: DayBar[], budget: number): number =>
  Math.max(1, budget, ...bars.map((b) => b.total));

/** How full a budget is, 0 … 1 (a spend without a budget is full). */
export function spentFraction(spent: number, budget: number): number {
  if (budget > 0) return Math.min(1, Math.max(0, spent / budget));
  return spent > 0 ? 1 : 0;
}
