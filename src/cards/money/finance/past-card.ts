/* ================================================================== *
 * past-card — what the Past cards share: Fibbers Bridge's spending table
 * (one fetch for the whole page) and the month the page shows, picked on
 * the month strip and followed by every card of the same `group`.
 * ================================================================== */
import type { TemplateResult } from "lit";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { SpendingTableResult, UsualFlag } from "../bank-api";
import type { DialogSpec } from "./dialog";
import { openFinanceDialog } from "./dialog-body";
import type { MonthBar } from "./figures";
import { FinanceCard, type FinanceCardConfig } from "./finance-card";
import { date, euros, exactEuros, monthLong, monthShort } from "./format";
import { choiceProblem } from "./grid";
import { categoryName, midSentence } from "./labels";
import { MonthSelection } from "./month";
import {
  BASES,
  fromUsual,
  monthIndex,
  readMonths,
  spendingRequest,
  type Basis,
  type CategoryMonth,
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

const SCHEMA = [
  {
    name: "basis",
    selector: { select: { options: BASES, mode: "dropdown" } },
  },
  { name: "count", selector: { number: { min: 1, max: 13, mode: "box" } } },
  { name: "group", selector: { text: {} } },
];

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

/** An amount next to its usual, with the bridge's verdict. */
interface Compared {
  value: number;
  usual: number;
  flag: UsualFlag;
}

/** "€43 more than usual"; empty when it is about usual or not judged yet. */
export function usualDifference(
  hl: unknown,
  { value, usual, flag }: Compared,
): string {
  if (flag !== "above" && flag !== "below") return "";
  const diff = fromUsual(value, usual);
  return t(hl, `money.diff.${diff < 0 ? "less" : "more"}`, {
    amount: euros(hl, Math.abs(diff)),
  });
}

/** "February 2031, €43 more than usual": under a window's title. */
export function comparedMonth(
  hl: unknown,
  month: string,
  compared: Compared,
): string {
  const same = compared.flag ? "money.diff.short_usual" : "money.usual.running";
  return `${month}, ${usualDifference(hl, compared) || t(hl, same)}`;
}

/** The last six months of a window as bars, the one starting at `start` marked. */
export const lastSix = (
  hl: unknown,
  basis: Basis,
  months: SpendingMonth[],
  start: string,
  amount: (i: number) => Pick<MonthBar, "value" | "flag">,
): MonthBar[] =>
  months
    .map((m, i) => ({
      ...amount(i),
      label: columnLabel(hl, basis, m),
      selected: m.start === start,
      partial: m.partial,
    }))
    .slice(-6);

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

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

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
        index: this.monthShown(months),
      });
    });
  }

  /** The month picked, else the one the page opens on. */
  protected monthShown(months: SpendingMonth[]): number {
    return monthIndex(months, this.month.value);
  }

  /** "February 2031", or "From 25 Jan" for a pay period. */
  protected monthName(m: SpendingMonth): string {
    return columnName(this.hass, this.basis(), m);
  }

  /** What the windows that compare a month with the others need to know. */
  protected monthParams(m: SpendingMonth): NonNullable<DialogSpec["params"]> {
    return {
      start: m.start,
      end: m.end,
      basis: this.basis(),
      count: this.config.count,
    };
  }

  /** Open the window of one category in month `m`. */
  protected openCategory(c: CategoryMonth, m: SpendingMonth): void {
    const hl = this.hass;
    openFinanceDialog(this, "category", {
      title: t(hl, "money.category.title", {
        amount: exactEuros(hl, c.value),
        category: midSentence(categoryName(hl, c.label)),
      }),
      subtitle: comparedMonth(hl, this.monthName(m), {
        value: c.value,
        usual: c.average,
        flag: c.flag,
      }),
      params: { ...this.monthParams(m), category: c.key },
    });
  }
}
