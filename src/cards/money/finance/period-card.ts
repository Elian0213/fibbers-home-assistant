/* ================================================================== *
 * period-card — what the cards of one pay period share, on top of the Past
 * cards: they show pay periods by default, open on the running one at every
 * visit, and know its last day and the days to payday from the day budget.
 * ================================================================== */
import { t } from "@shared/i18n";

import type { SpendingTableResult } from "../bank-api";
import { daysBetween } from "../bank-format";
import { readDayBudget } from "./day-budget";
import type { DialogSpec } from "./dialog";
import { openFinanceDialog } from "./dialog-body";
import { dateRange, exactEuros, monthLong } from "./format";
import { MonthSelection } from "./month";
import { PastCard } from "./past-card";
import { periodsAgo, type UnpaidCost } from "./pay-periods";
import type { Basis, SpendingMonth } from "./spending";

const DAY_BUDGET = "sensor.household_day_budget";

/** The bridge's category for rent (fibbers-bridge finance/rules.py, HOUSING_CATEGORY). */
const HOUSING = "wonen";

/** Base of the cards that show one pay period. */
export abstract class PeriodCard extends PastCard {
  protected month = new MonthSelection(
    this,
    () => this.config?.group || "period",
    true,
  );

  /** Pay periods, unless the config says months. */
  protected basis(): Basis {
    return this.config.basis ?? "period";
  }

  /** The day budget: it knows when the running period ends. */
  protected watched(): string[] {
    return [DAY_BUDGET];
  }

  /** The one picked, else the running one. */
  protected monthShown(months: SpendingMonth[]): number {
    const picked = months.findIndex((m) => m.key === this.month.value);
    return picked >= 0 ? picked : months.length - 1;
  }

  private get _budget() {
    return readDayBudget(this.hass?.states[DAY_BUDGET]?.attributes ?? {});
  }

  /** The last day; of the running period the one before payday. */
  protected lastDay(m: SpendingMonth): string {
    const period = m.partial ? this._budget?.period : null;
    return period?.start === m.start && period.end > m.end ? period.end : m.end;
  }

  /** "21 Feb – 20 Mar", or "February 2031" for a month. */
  protected datesOf(m: SpendingMonth, months: SpendingMonth[]): string {
    if (this.basis() === "month") return monthLong(this.hass, m.key);
    // The table ends today.
    const thisYear = months[months.length - 1].end.slice(0, 4);
    return dateRange(this.hass, m.start, this.lastDay(m), thisYear);
  }

  /** "This pay period, 18 days to payday", "Last pay period" or "7 pay periods ago". */
  protected whichPeriod(
    months: SpendingMonth[],
    index: number,
    short = false,
  ): string {
    const hl = this.hass;
    if (this.basis() === "month") return "";
    const ago = periodsAgo(months, index);
    if (ago === 1) return t(hl, "money.period.last");
    if (ago > 1) return t(hl, "money.period.ago", { count: ago });
    const budget = this._budget;
    const payday = budget?.calculation?.payday.date;
    const count = payday ? daysBetween(budget.today.date, payday) : 0;
    return !short && count > 0
      ? t(hl, "money.period.now_days", { count })
      : t(hl, "money.period.now");
  }

  /** The rent while it isn't paid, with its first day. */
  protected unpaid(): UnpaidCost[] {
    const open = (this._budget?.bills ?? [])
      .filter((b) => b.group === "rent" && b.status !== "paid")
      .sort((a, b) => a.date.localeCompare(b.date));
    if (!open.length) return [];
    const amount = open.reduce((sum, b) => sum + b.amount, 0);
    return [{ category: HOUSING, amount, date: open[0].date }];
  }

  /** Every payment of the period, or only what was spent. */
  protected openPayments(
    title: string,
    m: SpendingMonth,
    months: SpendingMonth[],
    more: DialogSpec["params"] = {},
  ): void {
    openFinanceDialog(this, "payments", {
      title,
      subtitle: this.under(months, months.indexOf(m)),
      params: { start: m.start, end: m.end, ...more },
    });
  }

  /** "This pay period, 21 Feb – 20 Mar": under a window's title. */
  protected under(months: SpendingMonth[], index: number): string {
    return [
      this.whichPeriod(months, index, true),
      this.datesOf(months[index], months),
    ]
      .filter(Boolean)
      .join(", ");
  }

  /** "Spent: €958.96". */
  protected amountTitle(name: string, amount: number): string {
    return `${t(this.hass, name)}: ${exactEuros(this.hass, amount)}`;
  }
}

/** What came in, also from a bridge that doesn't add it up itself. */
export const cameIn = (table: SpendingTableResult, i: number): number =>
  table.came_in?.values[i] ??
  (table.income.values[i] ?? 0) + (table.reimbursed?.values[i] ?? 0);
