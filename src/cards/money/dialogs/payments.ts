/* ================================================================== *
 * fibbers-finance-payments — a list of payments, newest first under a
 * heading per day, each with its time, what it was and the account and the
 * amount in cents; 25 at a time, with chips for money out, money in and
 * transfers. Either one or more accounts' payments (`transactions`, any
 * user), or every payment between two days, optionally of one category
 * (`bank_transactions`, admin only).
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";

import type { BankRequest } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { day } from "../finance/format";
import { paymentRow } from "../finance/parts";
import {
  byFilter,
  canChange,
  changeCategory,
  firstOfDay,
  newestFirst,
  PAYMENT_FILTERS,
  type PaymentFilter,
} from "../finance/payments";
import { BridgeQuery } from "../finance/store";

export interface PaymentsDialogConfig extends DialogBodyConfig {
  /** These accounts' payments: their balance sensors. */
  accounts?: string[];
  /** Or every payment from `start` to `end`… */
  start?: string;
  end?: string;
  /** …of only this category. */
  category?: string;
  /** The chip to start on. */
  filter?: PaymentFilter;
}

// The most the bridge sends for one account in one call.
const PER_ACCOUNT = 500;

type Source = "transactions" | "bank_transactions";
type Call = [Source, BankRequest<Source>];

/** Payments of accounts or of a period, newest first. */
@customElement("fibbers-finance-payments")
export class FibbersFinancePayments extends DialogBody<PaymentsDialogConfig> {
  @state() private _filter?: PaymentFilter;

  private _payments = new BridgeQuery<Source>(this, () => this._calls());

  private _calls(): Call[] | null {
    const c = this.config;
    if (!c) return null;
    if (c.accounts?.length)
      return c.accounts.map((entity_id) => [
        "transactions",
        { entity_id, limit: PER_ACCOUNT },
      ]);
    return [["bank_transactions", { start_date: c.start, end_date: c.end }]];
  }

  /** Accounts, or else a period: one of the two is needed. */
  protected configProblem(config: PaymentsDialogConfig): string | null {
    return config.accounts?.length || config.start
      ? null
      : "give `accounts` or `start` and `end`";
  }

  /** None: the dialog follows its query. */
  protected watched(): string[] {
    return [];
  }

  /** The chips, then the payments a heading over each day. */
  protected content(): TemplateResult {
    return this.withQuery(this._payments, () => {
      const hl = this.hass;
      const pages = this._payments.values ?? [];
      const { category } = this.config;
      const all = newestFirst(pages.map((p) => p.transactions)).filter(
        (tx) => !category || tx.category === category,
      );
      const filter = this._filter ?? this.config.filter ?? "all";
      const shown = byFilter(all, filter);
      const older = pages.some((p) => p.has_more);
      return html`${segmented<PaymentFilter>({
        options: PAYMENT_FILTERS.map((f) => ({
          value: f,
          label: t(hl, `money.payments.filter.${f}`),
        })),
        value: filter,
        onSelect: (f) => {
          this._filter = f;
          this.pages = 0;
        },
        label: t(hl, "money.payments.filter_label"),
      })}
      ${
        shown.length
          ? html`<div>
              ${this.paged(
                shown.map((tx, i) => ({ tx, first: firstOfDay(shown, i) })),
                ({ tx, first }) =>
                  html`${
                    first
                      ? html`<h3
                          class="m-0 border-b border-line pb-1 pt-3 text-[13px] font-semibold text-ink2"
                        >
                          ${day(hl, tx.date)}
                        </h3>`
                      : ""
                  }${paymentRow(hl, tx, {
                    onTap: canChange(this.hass, tx)
                      ? () =>
                          this.openOver(
                            "change-category",
                            changeCategory(hl, tx),
                          )
                      : undefined,
                  })}`,
              )}
            </div>`
          : html`<p class="m-0 py-3 text-[14px] text-ink2">
              ${t(hl, "money.payments.none")}
            </p>`
      }
      ${
        older
          ? html`<p class="m-0 text-[13px] text-ink2">
              ${t(hl, "money.payments.older")}
            </p>`
          : ""
      }`;
    });
  }
}
