/* ================================================================== *
 * fibbers-finance-income — what came in during one month of the Past page:
 * who it came from, every payment when a sender paid more than once, and
 * what came in each month against usual. The months come from the spending
 * table every Past card shares; the payments from `bank_transactions`,
 * which only an admin may ask.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { date, euros } from "../finance/format";
import {
  listRow,
  paymentRow,
  sectionNote,
  sectionState,
  sectionTitle,
  usualTone,
  usualWord,
} from "../finance/parts";
import { columnName } from "../finance/past-card";
import { byKind, incomeSources, newestFirst } from "../finance/payments";
import { readMonths, spendingRequest, type Basis } from "../finance/spending";
import { BridgeQuery } from "../finance/store";

export interface IncomeDialogConfig extends DialogBodyConfig {
  /** The first and last day of the month the Past page shows. */
  start: string;
  end: string;
  basis?: Basis;
  count?: number;
}

/** Where the income of one month came from, and the months next to it. */
@customElement("fibbers-finance-income")
export class FibbersFinanceIncome extends DialogBody<IncomeDialogConfig> {
  private _table = new BridgeQuery(this, () =>
    this.config
      ? [
          "spending_table",
          spendingRequest(this.config.basis, this.config.count),
        ]
      : null,
  );

  private _payments = new BridgeQuery(this, () =>
    this.config
      ? [
          "bank_transactions",
          { start_date: this.config.start, end_date: this.config.end },
        ]
      : null,
  );

  /** None: the dialog follows its queries. */
  protected watched(): string[] {
    return [];
  }

  /** The senders, their payments, then the months. */
  protected content(): TemplateResult {
    return html`${this._month()} ${this._months()}`;
  }

  private _month(): TemplateResult {
    const hl = this.hass;
    const q = this._payments;
    const title = sectionTitle(t(hl, "money.came_in.sources"));
    if (!q.value)
      return html`<section class="grid gap-1">
        ${title}${sectionState(hl, q.error)}
      </section>`;
    const payments = byKind(newestFirst([q.value.transactions]), "income");
    const sources = incomeSources(payments);
    if (!sources.length)
      return html`<section class="grid gap-1">
        ${title}${sectionNote(t(hl, "money.came_in.none"))}
      </section>`;
    return html`<section class="grid gap-1">
        ${title}
        <div>
          ${sources.map((s) =>
            listRow(
              s.name,
              euros(hl, s.total),
              "good",
              [
                s.payments.length > 1
                  ? t(hl, "money.category.payments", {
                      count: s.payments.length,
                    })
                  : date(hl, s.payments[0].date),
                s.account,
              ]
                .filter(Boolean)
                .join(" · "),
            ),
          )}
        </div>
      </section>
      ${
        payments.length > sources.length
          ? html`<section class="grid gap-1">
              ${sectionTitle(t(hl, "money.came_in.payments"))}
              <div>
                ${this.paged(payments, (tx) =>
                  paymentRow(hl, tx, { dated: true }),
                )}
              </div>
            </section>`
          : ""
      }`;
  }

  private _months(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const hl = this.hass;
      const basis = this.config.basis ?? "month";
      const months = readMonths(table)
        .filter((m) => m.cameIn != null)
        .reverse();
      if (!months.length || !table.income) return html``;
      return html`<section class="grid gap-1">
        ${sectionTitle(
          t(hl, "money.category.months", {
            usual: euros(hl, table.income.average),
          }),
        )}
        <div>
          ${months.map((m) =>
            listRow(
              columnName(hl, basis, m),
              euros(hl, m.cameIn ?? 0),
              usualTone(m.cameInFlag, true),
              usualWord(hl, m.cameInFlag),
            ),
          )}
        </div>
      </section>`;
    });
  }
}
