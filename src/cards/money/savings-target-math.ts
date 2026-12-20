/* ================================================================== *
 * savings-target-math — pure helpers of fibbers-savings-target: which what-if
 * is selected and its projection, and the needed-vs-pace chart (a staircase
 * that steps up by the needed amount on every payday, against a straight line
 * to the projection at the current pace) as SVG path data.
 * ================================================================== */
import type { BankGoal, WhatIf } from "./bank-api";
import { daysBetween, parseDay } from "./bank-format";
import { isoDay } from "./model";
import type { WhatIfChoice } from "./whatif";

/**
 * The selected what-if amount: `picked` while it is still offered, else the
 * daily budget's, else the middle choice; null without choices.
 */
export function pickWhatIf(
  choices: WhatIfChoice[],
  picked: number | undefined,
): number | null {
  if (!choices.length) return null;
  if (picked != null && choices.some((c) => c.value === picked)) return picked;
  const budget = choices.find((c) => c.kind === "budget");
  return (budget ?? choices[Math.floor(choices.length / 2)]).value;
}

/** The bridge's projection for one daily amount, if it sent one. */
export const whatIfFor = (
  results: WhatIf[],
  perDay: number | null,
): WhatIf | undefined =>
  perDay == null
    ? undefined
    : results.find((w) => Math.round(w.per_day) === perDay);

/**
 * `count` monthly paydays from `next` on (same day of the month, clamped to
 * the month's end), stopping after `until`.
 */
export function paydays(next: string, count: number, until: string): string[] {
  const first = parseDay(next);
  if (Number.isNaN(first.getTime())) return [];
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const last = new Date(first.getFullYear(), first.getMonth() + i + 1, 0);
    const day = Math.min(first.getDate(), last.getDate());
    const iso = isoDay(
      new Date(first.getFullYear(), first.getMonth() + i, day),
    );
    if (iso > until) break;
    out.push(iso);
  }
  return out;
}

/** One chart point: days from today, amount in euros. */
export interface ChartPoint {
  x: number;
  y: number;
}

export interface GoalChart {
  /** Days from today to the goal date. */
  days: number;
  min: number;
  max: number;
  needed: ChartPoint[];
  pace: ChartPoint[];
}

/** The two chart lines from today to the goal date; null when that date has passed. */
export function goalChart(
  goal: Pick<
    BankGoal,
    | "balance"
    | "goal"
    | "goal_date"
    | "needed_per_payday"
    | "paydays_left"
    | "projected_at_current_pace"
  >,
  nextPayday: string,
  today: string,
): GoalChart | null {
  const days = daysBetween(today, goal.goal_date);
  if (days <= 0) return null;
  const step = Math.max(0, goal.needed_per_payday);
  let y = goal.balance;
  const needed: ChartPoint[] = [{ x: 0, y }];
  paydays(nextPayday, goal.paydays_left, goal.goal_date).forEach((p) => {
    const x = Math.max(0, daysBetween(today, p));
    needed.push({ x, y });
    y += step;
    needed.push({ x, y });
  });
  needed.push({ x: days, y });
  const pace: ChartPoint[] = [
    { x: 0, y: goal.balance },
    { x: days, y: goal.projected_at_current_pace },
  ];
  const ys = [...needed, ...pace].map((p) => p.y).concat(goal.goal);
  return { days, min: Math.min(...ys), max: Math.max(...ys), needed, pace };
}

/** SVG path data for `points` in a `w` × `h` box (y grows downwards). */
export function linePath(
  points: ChartPoint[],
  chart: Pick<GoalChart, "days" | "min" | "max">,
  w: number,
  h: number,
): string {
  const span = chart.max - chart.min || 1;
  const sx = (x: number): number => (x / chart.days) * w;
  const sy = (y: number): number => h - ((y - chart.min) / span) * h;
  return points
    .map(
      (p, i) => `${i ? "L" : "M"}${+sx(p.x).toFixed(1)} ${+sy(p.y).toFixed(1)}`,
    )
    .join(" ");
}
