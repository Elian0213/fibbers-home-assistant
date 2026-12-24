/* ================================================================== *
 * period-card — what the cards of one pay period share, on top of the Past
 * cards: they show pay periods by default, open on the running one at every
 * visit, and know its last day and the days to payday from the day budget.
 * ================================================================== */
import { t } from "@shared/i18n";

import type { DialogSpec } from "./dialog";
import { openFinanceDialog } from "./dialog-body";
import { exactEuros } from "./format";
import { MonthSelection } from "./month";
import { PastCard } from "./past-card";
import { periodsAgo } from "./pay-periods";
import { DAY_BUDGET, lastDay, periodDates, whichPeriod } from "./period-names";
import type { Basis, SpendingMonth } from "./spending";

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

  /** The last day; of the running period the one before payday. */
  protected lastDay(m: SpendingMonth): string {
    return lastDay(this.hass, m);
  }

  /** "21 Feb – 20 Mar", or "February 2031" for a month. */
  protected datesOf(m: SpendingMonth, months: SpendingMonth[]): string {
    return periodDates(this.hass, this.basis(), m, months);
  }

  /** "This pay period, 18 days to payday" and so on. */
  protected whichPeriod(
    months: SpendingMonth[],
    index: number,
    short = false,
  ): string {
    return whichPeriod(this.hass, this.basis(), months, index, short);
  }

  /** What the windows need: the days, and which pay period it is (0 the running one). */
  protected periodParams(
    m: SpendingMonth,
    months: SpendingMonth[],
  ): NonNullable<DialogSpec["params"]> {
    return {
      ...this.monthParams(m),
      ...(this.basis() === "period"
        ? { period: -periodsAgo(months, months.indexOf(m)) }
        : {}),
    };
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
      params: { ...this.periodParams(m, months), ...more },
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
