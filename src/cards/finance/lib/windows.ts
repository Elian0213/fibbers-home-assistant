/* How the windows that several cards open are titled and what they get, so each looks
 * the same from everywhere. */
import { t } from "@shared/i18n";

import type { PastDayResult } from "../bank-api";
import type { DayBudget } from "./day-budget";
import type { DialogSpec } from "./dialog";
import { date, day, euros, exactEuros, fullDate } from "./format";
import { verdict, type Plan } from "./insights";

/** `why`: the sum behind today's budget. */
export const whyWindow = (
  hl: unknown,
  { today }: DayBudget,
  entity: string,
): DialogSpec => ({
  title: t(hl, "money.why.title", { amount: euros(hl, today.budget) }),
  params: { entity },
});

/** "€30 over plan since payday". */
export const planTitle = (hl: unknown, plan: Plan): string =>
  t(hl, `money.insights.plan.${verdict(plan)}`, {
    amount: euros(hl, Math.abs(plan.difference)),
  });

/** `progress`: the plan since payday next to what was spent. */
export const progressWindow = (
  hl: unknown,
  { period }: DayBudget,
  entity: string,
): DialogSpec => ({
  title: t(hl, "money.progress.title"),
  subtitle: period
    ? t(hl, "money.past.period", { date: date(hl, period.start) })
    : undefined,
  params: { entity },
});

/** `bills`: what is still to pay this period. */
export const billsWindow = (
  hl: unknown,
  { billTotals, period }: DayBudget,
  entity: string,
): DialogSpec => ({
  title: t(hl, "money.bills.dialog_title", {
    amount: exactEuros(hl, billTotals?.toKeep ?? 0),
  }),
  subtitle: period
    ? t(hl, "money.bills.dialog_sub", { date: date(hl, period.end) })
    : undefined,
  params: { entity },
});

/** `save-amount`: how much still goes to savings until payday. */
export const saveAmountWindow = (
  hl: unknown,
  { calculation }: DayBudget,
  entity: string,
): DialogSpec => ({
  title: t(hl, "money.save.title"),
  subtitle: calculation
    ? t(hl, "money.save.sub", { date: date(hl, calculation.payday.date) })
    : undefined,
  params: { entity },
});

/** `day`, for one that is over: what it spent, next to its budget. */
export const pastDayWindow = (hl: unknown, d: PastDayResult): DialogSpec => ({
  title: t(hl, `money.week.${d.complete ? "spent_on" : "so_far_on"}`, {
    amount: euros(hl, d.spent),
    day: day(hl, d.date),
  }),
  subtitle: d.budget
    ? t(hl, "money.week.budget", { amount: euros(hl, d.budget) })
    : t(hl, "money.week.no_budget"),
  params: { date: d.date, past: true },
});

/** `coming-in`: every salary and allowance still to come. */
export const comingInWindow = (hl: unknown, entity: string): DialogSpec => ({
  title: t(hl, "money.links.coming_in"),
  params: { entity },
});

/** `income`: everything that came in between two days of a pay period. */
export const incomeWindow = (
  hl: unknown,
  range: { start: string; end: string },
): DialogSpec => ({
  title: t(hl, "money.summary.came_in"),
  subtitle: t(hl, "money.past.period", { date: date(hl, range.start) }),
  params: { ...range, basis: "period" },
});

/** `payday-amount`: what one of the later paydays puts in savings. */
export const paydayAmountWindow = (
  hl: unknown,
  payday: string,
  entity: string,
): DialogSpec => ({
  title: t(hl, "money.save.title"),
  subtitle: t(hl, "money.save.on_payday", { date: fullDate(hl, payday) }),
  params: { entity, date: payday },
});
