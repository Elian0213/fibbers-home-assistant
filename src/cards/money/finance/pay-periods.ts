/* ================================================================== *
 * pay-periods — what the pay period cards work out from the spending
 * table: how a category compares with usual, the bars of its last six
 * periods, and the savings after each period with what was added to them.
 * ================================================================== */
import type { SpendingTableResult, UsualFlag } from "../bank-api";
import { flagAt, type SpendingMonth } from "./spending";

/** How many pay periods the small bars of a category show. */
export const TREND_PERIODS = 6;

/** A fixed cost that isn't paid yet, by the category it's paid in. */
export interface UnpaidCost {
  category: string;
  amount: number;
  date: string;
}

/**
 * A category next to its usual amount, in whole euros. A finished period is
 * about usual, more or less; the running one has some left, or is over it.
 */
export type Against =
  | { is: "usual" }
  | { is: "more" | "less" | "over"; amount: number }
  | { is: "left"; amount: number; usual: number }
  | { is: "due"; amount: number; date: string };

interface Value {
  value: number;
  /** Null while no pay period is complete. */
  average: number | null;
  flag: UsualFlag;
  partial: boolean;
}

/** Null when there is no usual amount to compare with. */
export function againstUsual({
  value,
  average,
  flag,
  partial,
}: Value): Against | null {
  if (!average) return null;
  // The difference is rounded once, not each of the two amounts.
  const over =
    Math.round(Math.abs(value - average)) * (value < average ? -1 : 1);
  if (partial)
    return over > 0
      ? { is: "over", amount: over }
      : { is: "left", amount: Math.abs(over), usual: Math.round(average) };
  if (!flag) return null;
  if (flag === "normal") return { is: "usual" };
  return { is: flag === "above" ? "more" : "less", amount: Math.abs(over) };
}

/** `size` pay periods that have the one at `index` in them: [first, last]. */
export function shownPeriods(
  count: number,
  index: number,
  size: number,
): [number, number] {
  const first = Math.max(0, Math.min(index, count - size));
  return [first, Math.min(count, first + size) - 1];
}

/** One category of the period shown. */
export interface TrendRow {
  key: string;
  label: string;
  icon: string;
  value: number;
  against: Against | null;
  /** Above usual, so its bar and words are red. */
  over: boolean;
  /** What six pay periods spent, oldest first, and which one is shown. */
  bars: number[];
  shown: number;
}

/**
 * The categories of period `i`, largest first. One without spending in the
 * six periods and without a usual amount is left out. `unpaid` are the costs
 * to say the day of while nothing was paid in their category.
 */
export function trendRows(
  table: SpendingTableResult,
  i: number,
  unpaid: UnpaidCost[],
): TrendRow[] {
  // The six up to this one, or the first six.
  const first = Math.max(0, i - TREND_PERIODS + 1);
  const { partial } = table.columns[i];
  return table.rows
    .map((row): TrendRow => {
      const value = row.values[i] ?? 0;
      const due = unpaid.find((cost) => cost.category === row.category);
      const against: Against | null =
        partial && due && !value
          ? { is: "due", amount: Math.round(due.amount), date: due.date }
          : againstUsual({
              value,
              average: row.average,
              flag: flagAt(row, i),
              partial,
            });
      return {
        key: row.category,
        label: row.label,
        icon: row.icon,
        value,
        against,
        over: against?.is === "over" || against?.is === "more",
        bars: row.values.slice(first, first + TREND_PERIODS),
        shown: i - first,
      };
    })
    .filter(
      (row) => row.bars.some(Boolean) || row.against != null || row.value !== 0,
    )
    .sort((a, b) => b.value - a.value);
}

/** The savings after one pay period; `rest` and `block` are shares of the highest bar. */
export interface GrowthBar {
  key: string;
  start: string;
  end: string;
  after: number;
  /** Added, or below zero when more was taken out. */
  change: number;
  rest: number;
  /** What was added, or what is gone. */
  block: number;
  taken: boolean;
}

/** A bar per pay period; none while the bridge doesn't know the savings. */
export function growthBars({
  columns,
  savings,
}: SpendingTableResult): GrowthBar[] {
  const { after, values } = savings;
  if (!after || after.some((amount) => amount == null)) return [];
  const known = after as number[];
  // With money taken out the bar is as high as it was before.
  const heights = known.map((amount, i) => amount + Math.max(0, -values[i]));
  const top = Math.max(1, ...heights);
  return columns.map(({ key, start, end }, i) => {
    const change = values[i];
    const rest = Math.max(0, known[i] - Math.max(0, change));
    return {
      key,
      start,
      end,
      after: known[i],
      change,
      rest: rest / top,
      block: Math.max(0, Math.min(Math.abs(change), heights[i])) / top,
      taken: change < 0,
    };
  });
}

// Sizes of the amounts above the bars, in pixels: smaller comes before short.
const AMOUNT_SIZES = [16, 13, 12];

/** How the amounts above the bars are written. */
export interface AmountForm {
  size: number;
  /** "+1k" in place of "+€1,000", for all of them. */
  short: boolean;
}

/**
 * The largest form, from `size` down, in which every amount fits in `room`
 * pixels; when one doesn't, all are short, so they can be compared.
 */
export function amountForm(
  amounts: string[],
  room: number,
  size: number,
  width: (text: string, size: number) => number,
): AmountForm {
  const sizes = AMOUNT_SIZES.filter((s) => s <= size);
  const fits = sizes.find(
    (s) => !room || amounts.every((text) => width(text, s) <= room),
  );
  return { size: fits ?? sizes[sizes.length - 1], short: fits == null };
}

/** The month under each bar; with the day when two periods start in it. */
export const barLabels = (
  starts: string[],
): { start: string; day: boolean }[] =>
  starts.map((start) => ({
    start,
    day: starts.filter((s) => s.slice(0, 7) === start.slice(0, 7)).length > 1,
  }));

/**
 * The year to show with the dates of period `i`: only when a later one starts
 * and ends in the same months, so there is something to mix it up with. Of a
 * period over New Year it's the year it ends in.
 */
export function yearNeeded(
  periods: { start: string; end: string }[],
  i: number,
): string | null {
  const months = ({ start, end }: { start: string; end: string }): string =>
    `${start.slice(5, 7)} ${end.slice(5, 7)}`;
  const { [i]: period } = periods;
  const again = periods.slice(i + 1).some((p) => months(p) === months(period));
  return again ? period.end.slice(0, 4) : null;
}

/** 0 for the running pay period, 1 for the one before it. */
export const periodsAgo = (periods: SpendingMonth[], index: number): number =>
  periods.length - 1 - index;

/** What came in, also from a bridge that doesn't add it up itself. */
export const cameIn = (table: SpendingTableResult, i: number): number =>
  table.came_in?.values[i] ??
  (table.income.values[i] ?? 0) + (table.reimbursed?.values[i] ?? 0);
