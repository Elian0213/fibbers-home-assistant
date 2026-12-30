/* What came in during one month of the Past page: who it came from, or every payment,
 * and the last months as bars. The months come from the spending table every Past card
 * shares; the payments from `bank_transactions`, which only an admin may ask. */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { mark } from "@/foundation/mark";

import type { SpendingTableResult, TxItem } from "../bank-api";
import { readDayBudget } from "../lib/day-budget";
import { DialogBody, type DialogBodyConfig } from "../lib/dialog-body";
import { pastBars } from "../lib/figures";
import { day, signedEuros } from "../lib/format";
import {
  actionButton,
  lead,
  row,
  rowSection,
  sectionNote,
  sectionState,
} from "../lib/parts";
import { lastSix } from "../lib/past-card";
import { cameIn } from "../lib/pay-periods";
import { DAY_BUDGET, sixPeriods } from "../lib/period-names";
import {
  byKind,
  incomeSources,
  newestFirst,
  type IncomeSource,
} from "../lib/payments";
import { incomeSays, type Says } from "../lib/sentences";
import {
  readMonths,
  spendingRequest,
  type Basis,
  type SpendingMonth,
} from "../lib/spending";
import { BridgeQuery } from "../lib/store";

interface IncomeDialogConfig extends DialogBodyConfig {
  /** The first and last day of the month the Past page shows. */
  start: string;
  end: string;
  basis?: Basis;
  count?: number;
  /** Which pay period of the Past page this is: 0 the running one, -1 the one before. */
  period?: number;
}

// Money that came in, in front of each row.
const IN = { lead: mark({ glyph: "in", tone: "in" }), tone: "text-mint" };

@registerElement("fibbers-finance-income")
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

  protected watched(): string[] {
    return [DAY_BUDGET];
  }

  protected content(): TemplateResult {
    const title = this._each
      ? "money.came_in.payments"
      : "money.came_in.sources";
    const { value } = this._table;
    const months = value ? readMonths(value) : [];
    const i = months.findIndex((m) => m.start === this.config.start);
    // The payments are there too while the months aren't.
    return html`${value && i >= 0 ? lead(this._says(value, months[i], i)) : ""}
    ${rowSection(t(this.hass, title), "", this._rows())}
    ${this.withQuery(this._table, (table) => this._months(table, readMonths(table)))}`;
  }

  private _says(table: SpendingTableResult, m: SpendingMonth, i: number): Says {
    const still = m.partial ? this._stillComes() : undefined;
    const usual = this._ofPeriod
      ? (table.came_in ?? table.income)
      : table.income;
    return incomeSays(this.hass, {
      total: this._ofPeriod ? cameIn(table, i) : m.cameIn,
      usual: usual.average || null,
      running: m.partial,
      still,
    });
  }

  /** What the running pay period still gets, with its first day. */
  private _stillComes(): { amount: number; date: string | null } | undefined {
    const attrs = this.hass?.states[DAY_BUDGET]?.attributes;
    const m = attrs && readDayBudget(attrs);
    const end = m?.period?.end;
    if (!this._ofPeriod || !end) return undefined;
    const incomes = m.incomes.filter((i) => i.date <= end);
    if (!incomes.length) return undefined;
    return {
      amount: incomes.reduce((sum, i) => sum + i.amount, 0),
      date: incomes.length === 1 && !incomes[0].late ? incomes[0].date : null,
    };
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
      "min-h-12! w-full",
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
          row(tx.counterparty || tx.title, signedEuros(hl, tx.amount, true), {
            ...IN,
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
      signedEuros(
        hl,
        back.reduce((sum, tx) => sum + tx.amount, 0),
        true,
      ),
      { ...IN, sub: names.join(", ") },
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
    return row(name, signedEuros(hl, total, true), {
      ...IN,
      sub: [when, ...accounts].join(", "),
    });
  }

  private _months(
    table: SpendingTableResult,
    months: SpendingMonth[],
  ): TemplateResult {
    const hl = this.hass;
    const { basis = "month", start } = this.config;
    if (this._ofPeriod)
      return pastBars(
        hl,
        t(hl, "money.strip.last_six_period"),
        sixPeriods(hl, months, start, (i) => ({
          value: cameIn(table, i),
          over: false,
        })),
        {
          line: (table.came_in ?? table.income).average || null,
          fill: "mint",
        },
      );
    return pastBars(
      hl,
      t(hl, "money.strip.last_six"),
      lastSix(hl, basis, months, start, (i) => ({
        value: months[i].cameIn,
        over: false,
      })),
      { line: table.income.average, fill: "mint" },
    );
  }
}
