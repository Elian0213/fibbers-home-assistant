/* ================================================================== *
 * past-card — what the Past cards share: Fibbers Bridge's spending table
 * (one fetch for the whole page) and the month the page shows, picked on
 * the month strip and followed by every card of the same `group`.
 * ================================================================== */
import type { TemplateResult } from "lit";

import { t } from "@shared/i18n";

import type { SpendingTableResult } from "../bank-api";
import { FinanceCard, type FinanceCardConfig } from "./finance-card";
import { date, monthLong, monthShort } from "./format";
import { choiceProblem } from "./grid";
import { MonthSelection } from "./month";
import {
  BASES,
  monthIndex,
  readMonths,
  spendingRequest,
  type Basis,
  type SpendingMonth,
} from "./spending";
import { BridgeQuery } from "./store";

export interface PastCardConfig extends FinanceCardConfig {
  /** Calendar months (default) or the household's pay periods. */
  basis?: Basis;
  /** Cards with the same group show the same month (default "past"). */
  group?: string;
  /** How many months (or periods) back, 1 to 13 (default 13). Cards that
   * agree on basis and count share one fetch. */
  count?: number;
}

/** The data a Past card draws: the table, its months and the one shown. */
export interface PastView {
  table: SpendingTableResult;
  months: SpendingMonth[];
  /** The index of the month shown. */
  index: number;
}

/** "February 2031", or "From 25 Jan" for a pay period. */
export const columnName = (
  hl: unknown,
  basis: Basis,
  m: Pick<SpendingMonth, "key" | "start">,
): string =>
  basis === "period"
    ? t(hl, "money.past.period", { date: date(hl, m.start) })
    : monthLong(hl, m.key);

/** "Feb", or "25 Jan" for a pay period: a column label. */
export const columnLabel = (
  hl: unknown,
  basis: Basis,
  m: Pick<SpendingMonth, "key" | "start">,
): string => (basis === "period" ? date(hl, m.start) : monthShort(hl, m.key));

/** Base of the Past cards; a subclass draws `past()`. */
export abstract class PastCard<
  C extends PastCardConfig = PastCardConfig,
> extends FinanceCard<C> {
  protected table = new BridgeQuery(this, () =>
    this.config
      ? ["spending_table", spendingRequest(this.basis(), this.config.count)]
      : null,
  );

  protected month = new MonthSelection(
    this,
    () => this.config?.group || "past",
  );

  /** The card for one month of the table. */
  protected abstract past(view: PastView): TemplateResult;

  /** A basis this card knows, and 1 to 13 months. */
  protected configProblem(config: C): string | null {
    const { count } = config;
    if (
      count != null &&
      !(Number.isInteger(count) && count >= 1 && count <= 13)
    )
      return "count must be a whole number from 1 to 13";
    return choiceProblem("basis", config.basis, BASES);
  }

  /** None: the card follows its query, the month and a bank sync. */
  protected watched(): string[] {
    return [];
  }

  /** Months or pay periods. */
  protected basis(): Basis {
    return this.config.basis ?? "month";
  }

  /** The table, or the state to show while there is none. */
  protected content(): TemplateResult {
    return this.withQuery(this.table, (table) => {
      const months = readMonths(table);
      if (!months.length) return this.empty(t(this.hass, "money.past.empty"));
      return this.past({
        table,
        months,
        index: monthIndex(months, this.month.value),
      });
    });
  }

  /** "February 2031", or "From 25 Jan" for a pay period. */
  protected monthName(m: SpendingMonth): string {
    return columnName(this.hass, this.basis(), m);
  }

  /** "Feb", or "25 Jan" for a pay period: a column label. */
  protected monthLabel(m: SpendingMonth): string {
    return columnLabel(this.hass, this.basis(), m);
  }
}
