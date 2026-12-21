/* ================================================================== *
 * fibbers-finance-payments — the payments of one month, or of one
 * category in it: newest first, a heading per day, each with its time,
 * category and account and the amount in cents. 25 at a time. From
 * `bank_transactions`, which only an admin may ask.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { TxItem } from "../bank-api";
import { DialogBody } from "../finance/dialog-body";
import type { FinanceCardConfig } from "../finance/finance-card";
import { day, signedEuros } from "../finance/format";
import { listRow, type Tone } from "../finance/parts";
import { BridgeQuery } from "../finance/store";

export interface PaymentsDialogConfig extends FinanceCardConfig {
  /** The first and last day. */
  start: string;
  end: string;
  /** Only this category's payments. */
  category?: string;
}

const TONES: Record<TxItem["kind"], Tone> = {
  expense: "plain",
  income: "good",
  reimbursement: "good",
  transfer: "savings",
};

/** A payment, and whether it opens a new day in the list. */
interface Line {
  tx: TxItem;
  firstOfDay: boolean;
}

/** Every payment of a month, newest first. */
@customElement("fibbers-finance-payments")
export class FibbersFinancePayments extends DialogBody<PaymentsDialogConfig> {
  private _payments = new BridgeQuery(this, () =>
    this.config
      ? [
          "bank_transactions",
          { start_date: this.config.start, end_date: this.config.end },
        ]
      : null,
  );

  /** None: the dialog follows its query. */
  protected watched(): string[] {
    return [];
  }

  /** The payments, a heading over each day. */
  protected content(): TemplateResult {
    return this.withQuery(this._payments, ({ transactions }) => {
      const { category } = this.config;
      const shown = category
        ? transactions.filter((tx) => tx.category === category)
        : transactions;
      if (!shown.length) return this.empty(t(this.hass, "money.payments.none"));
      const lines: Line[] = shown.map((tx, i) => ({
        tx,
        firstOfDay: i === 0 || shown[i - 1].date !== tx.date,
      }));
      return html`<div>${this.paged(lines, (l) => this._line(l))}</div>`;
    });
  }

  private _line({ tx, firstOfDay }: Line): TemplateResult {
    const hl = this.hass;
    const sub = [tx.time, tx.category_label, tx.account]
      .filter(Boolean)
      .join(" · ");
    return html`${
      firstOfDay
        ? html`<h3
            class="m-0 border-b border-line pb-1 pt-3 text-[13px] font-semibold text-ink2"
          >
            ${day(hl, tx.date)}
          </h3>`
        : ""
    }
    ${listRow(tx.title, signedEuros(hl, tx.amount, true), TONES[tx.kind], sub)}`;
  }
}
