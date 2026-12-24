/* ================================================================== *
 * fibbers-finance-income — what came in during one month of the Past page:
 * who it came from, or every payment, and the last months as bars. The
 * months come from the spending table every Past card shares; the payments
 * from `bank_transactions`, which only an admin may ask.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { TxItem } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { monthBars, periodBars } from "../finance/figures";
import { day, exactEuros } from "../finance/format";
import {
  actionButton,
  row,
  rowSection,
  sectionNote,
  sectionState,
} from "../finance/parts";
import { lastSix } from "../finance/past-card";
import { cameIn } from "../finance/pay-periods";
import { sixPeriods } from "../finance/period-names";
import {
  byKind,
  incomeSources,
  newestFirst,
  type IncomeSource,
} from "../finance/payments";
import { readMonths, spendingRequest, type Basis } from "../finance/spending";
import { BridgeQuery } from "../finance/store";

export interface IncomeDialogConfig extends DialogBodyConfig {
  /** The first and last day of the month the Past page shows. */
  start: string;
  end: string;
  basis?: Basis;
  count?: number;
  /** Which pay period of the Past page this is: 0 the running one, -1 the one before. */
  period?: number;
}

/** Where the income of one month came from, and the months next to it. */
@customElement("fibbers-finance-income")
export class FibbersFinanceIncome extends DialogBody<IncomeDialogConfig> {
  /** Every payment in place of the senders. */
  @state() private _each = false;

  private _table = new BridgeQuery(this, () =>
    this.config
      ? [
          "spending_table",
          spendingRequest(this.config.basis, this.config.count),
        ]
      : null,
  );

  private _payments = new BridgeQuery(this, () =>
    this.config && !this._ofPeriod
      ? [
          "bank_transactions",
          { start_date: this.config.start, end_date: this.config.end },
        ]
      : null,
  );

  // Of a pay period, with what was paid back: the numbers of the Past page.
  private _flow = new BridgeQuery(this, () =>
    this._ofPeriod
      ? ["money_flow", { flow: "in", period: this.config.period, limit: 500 }]
      : null,
  );

  private get _ofPeriod(): boolean {
    return this.config?.period != null;
  }

  /** None: the window follows its queries. */
  protected watched(): string[] {
    return [];
  }

  /** The senders or their payments, then the months. */
  protected content(): TemplateResult {
    const title = this._each
      ? "money.came_in.payments"
      : "money.came_in.sources";
    return html`${rowSection(t(this.hass, title), "", this._rows())}
    ${this._months()}`;
  }

  /** Between the senders and every payment, when a sender paid more than once. */
  protected footer(): TemplateResult | null {
    const hl = this.hass;
    const count = this._income()?.length ?? 0;
    if (this._ofPeriod ? !count : count <= this._sources().length) return null;
    return actionButton(
      this._each
        ? t(hl, "money.came_in.sources")
        : t(hl, "money.came_in.all", { count }),
      () => {
        this._each = !this._each;
        this.pages = 0;
      },
      "w-full",
    );
  }

  private _income(): TxItem[] | null {
    if (this._ofPeriod) return this._flow.value?.transactions ?? null;
    const { value } = this._payments;
    return value ? byKind(newestFirst([value.transactions]), "income") : null;
  }

  private _sources(): IncomeSource[] {
    return incomeSources(this._income() ?? []);
  }

  private _rows(): TemplateResult {
    const hl = this.hass;
    const income = this._income();
    if (!income)
      return sectionState(hl, this._flow.error ?? this._payments.error);
    if (!income.length)
      return sectionNote(
        t(hl, `money.came_in.none${this._ofPeriod ? "_period" : ""}`),
      );
    return this._each
      ? this.paged(income, (tx) =>
          row(tx.counterparty || tx.title, exactEuros(hl, tx.amount), {
            sub: `${day(hl, tx.date)}, ${tx.account}`,
          }),
        )
      : html`${this.paged(this._sources(), (s) => this._source(s))}
        ${this._paidBack(income)}`;
  }

  /** What others paid back, as one line: it is no income. */
  private _paidBack(income: TxItem[]): TemplateResult | "" {
    const back = byKind(income, "reimbursement");
    if (!back.length) return "";
    const hl = this.hass;
    const names = [...new Set(back.map((tx) => tx.counterparty || tx.title))];
    return row(
      t(hl, "money.left.paid_back"),
      exactEuros(
        hl,
        back.reduce((sum, tx) => sum + tx.amount, 0),
      ),
      { sub: names.join(", ") },
    );
  }

  private _source({
    name,
    total,
    payments,
    accounts,
  }: IncomeSource): TemplateResult {
    const hl = this.hass;
    const when =
      payments.length > 1
        ? t(hl, "money.category.payments", { count: payments.length })
        : day(hl, payments[0].date);
    return row(name, exactEuros(hl, total), {
      sub: [when, ...accounts].join(", "),
    });
  }

  private _months(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const { basis = "month", start } = this.config;
      const months = readMonths(table);
      if (this._ofPeriod)
        return periodBars(
          this.hass,
          (table.came_in ?? table.income).average || null,
          sixPeriods(this.hass, months, start, (i) => ({
            value: cameIn(table, i),
            over: false,
          })),
        );
      return monthBars(
        this.hass,
        table.income.average,
        lastSix(this.hass, basis, months, start, (i) => ({
          value: months[i].cameIn,
          flag: months[i].cameInFlag,
        })),
        true,
      );
    });
  }
}
