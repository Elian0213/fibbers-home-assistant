/* ================================================================== *
 * period-names — how a pay period is called on the Past page and in its
 * windows: its dates, and how long ago it was. The running one ends the day
 * before payday, which the day budget knows; the spending table ends today.
 * ================================================================== */
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import { daysBetween } from "../bank-format";
import { readDayBudget } from "./day-budget";
import type { PeriodBar } from "./figures";
import { date, fullDate, monthLong, monthShort } from "./format";
import {
  barLabels,
  periodsAgo,
  TREND_PERIODS,
  yearNeeded,
  type UnpaidCost,
} from "./pay-periods";
import type { Basis, SpendingMonth } from "./spending";

export const DAY_BUDGET = "sensor.household_day_budget";

/** The bridge's category for rent (fibbers-bridge finance/rules.py, HOUSING_CATEGORY). */
const HOUSING = "wonen";

type Hass = HomeAssistant | undefined;

const budgetOf = (hass: Hass) =>
  readDayBudget(hass?.states[DAY_BUDGET]?.attributes ?? {});

/** The last day; of the running period the one before payday. */
export function lastDay(hass: Hass, m: SpendingMonth): string {
  const period = m.partial ? budgetOf(hass)?.period : null;
  return period?.start === m.start && period.end > m.end ? period.end : m.end;
}

/** "21 Feb – 20 Mar", with a year when another one has the same months, or "February 2031" for a month. */
export function periodDates(
  hass: Hass,
  basis: Basis,
  m: SpendingMonth,
  months: SpendingMonth[],
): string {
  if (basis === "month") return monthLong(hass, m.key);
  const spans = months.map((p) => ({ start: p.start, end: lastDay(hass, p) }));
  const { start, end } = spans[months.indexOf(m)];
  const year = yearNeeded(spans, months.indexOf(m));
  const dates = `${date(hass, start)} \u2013 ${date(hass, end)}`;
  return year ? `${dates} ${year}` : dates;
}

/** "18 December 2031 to 24 January 2032": what is read out, always with the years. */
export const fullPeriodDates = (
  hass: Hass,
  basis: Basis,
  m: SpendingMonth,
): string =>
  basis === "month"
    ? monthLong(hass, m.key)
    : t(hass, "money.period.dates", {
        from: fullDate(hass, m.start),
        until: fullDate(hass, lastDay(hass, m)),
      });

/** "This pay period, 18 days to payday" (`short` without the days), "Last pay period" or "7 pay periods ago". */
export function whichPeriod(
  hass: Hass,
  basis: Basis,
  months: SpendingMonth[],
  index: number,
  short = false,
): string {
  if (basis === "month") return "";
  const ago = periodsAgo(months, index);
  if (ago === 1) return t(hass, "money.period.last");
  if (ago > 1) return t(hass, "money.period.ago", { count: ago });
  const budget = budgetOf(hass);
  const payday = budget?.calculation?.payday.date;
  const count = payday ? daysBetween(budget.today.date, payday) : 0;
  return !short && count > 0
    ? t(hass, "money.period.now_days", { count })
    : t(hass, "money.period.now");
}

/** The rent while it isn't paid, with its first day. */
export function unpaidRent(hass: Hass): UnpaidCost[] {
  const open = (budgetOf(hass)?.bills ?? [])
    .filter((b) => b.group === "rent" && b.status !== "paid")
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!open.length) return [];
  const amount = open.reduce((sum, b) => sum + b.amount, 0);
  return [{ category: HOUSING, amount, date: open[0].date }];
}

/** The month a period starts in, or the day when two start in it. */
export function periodLabels(hass: Hass, months: SpendingMonth[]): string[] {
  return barLabels(months.map((m) => m.start)).map(({ start, day }) =>
    day ? date(hass, start) : monthShort(hass, start.slice(0, 7)),
  );
}

/** The six pay periods up to the one starting at `start`, or the first six. */
export function sixPeriods(
  hass: Hass,
  months: SpendingMonth[],
  start: string,
  amount: (i: number) => Pick<PeriodBar, "value" | "over">,
): PeriodBar[] {
  const index = months.findIndex((m) => m.start === start);
  const first = Math.max(0, index - TREND_PERIODS + 1);
  const labels = periodLabels(hass, months);
  return months
    .map((_, i) => ({ ...amount(i), label: labels[i], shown: i === index }))
    .slice(first, first + TREND_PERIODS);
}
