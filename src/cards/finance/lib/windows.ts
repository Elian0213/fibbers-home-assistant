/* How the windows that several cards open are titled and what they get, so each looks
 * the same from everywhere. */
import { t } from "@shared/i18n";

import type { DayBudget } from "./day-budget";
import type { DialogSpec } from "./dialog";
import { date, euros, fullDate, longDate, longDay } from "./format";
import { verdict, type Plan } from "./insights";

/** `why`: the sum behind today's budget. */
export const whyWindow = (
  hl: unknown,
  { today, calculation }: DayBudget,
  entity: string,
): DialogSpec => ({
  title: t(hl, "money.why.title", { amount: euros(hl, today.budget) }),
  subtitle: calculation
    ? t(hl, "money.save.sub", { date: longDate(hl, calculation.payday.date) })
    : undefined,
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

/** `bills`: the fixed costs of this period. */
export const billsWindow = (
  hl: unknown,
  { period }: DayBudget,
  entity: string,
): DialogSpec => ({
  title: t(hl, "money.bills.title"),
  subtitle: period
    ? t(hl, "money.flow.title", { date: longDate(hl, period.end) })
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

/** `day`: what comes in and goes out, or what it cost once it is over. */
export const dayWindow = (
  hl: unknown,
  day: string,
  params: Record<string, unknown>,
  under?: string,
): DialogSpec => ({
  title: longDay(hl, day),
  subtitle: under,
  params: { ...params, date: day },
});

/** `coming-in`: every salary and allowance still to come. */
export const comingInWindow = (hl: unknown, entity: string): DialogSpec => ({
  title: t(hl, "money.coming_in.title"),
  subtitle: t(hl, "money.coming_in.sub"),
  params: { entity },
});

/** `income`: everything that came in between two days of a pay period. */
export const incomeWindow = (
  hl: unknown,
  range: { start: string; end: string },
): DialogSpec => ({
  title: t(hl, "money.came_in.window"),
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
