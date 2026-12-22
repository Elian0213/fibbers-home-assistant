/* ================================================================== *
 * fibbers-finance-payments — a list of payments, newest first under a
 * heading per day, each with what it was, the account and the amount in
 * cents; 25 at a time, with chips for money out, money in and transfers,
 * and a search field for a longer list. Either one or more accounts'
 * payments (`transactions`, any user), or (`bank_transactions`, admin only)
 * every payment between two days, those in one line of the day budget's sum
 * or those behind a question.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { BankTransactionsRequest, TxItem, TxKind } from "../bank-api";
import { page, PAGE_SIZE } from "../finance/dialog";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import {
  actionButton,
  chips,
  paymentList,
  searchField,
} from "../finance/parts";
import {
  accountCall,
  byFilter,
  byKind,
  changeCategory,
  newestFirst,
  PAYMENT_FILTERS,
  PaymentSearch,
  type PaymentCall,
  type PaymentFilter,
} from "../finance/payments";
import { BridgeQuery } from "../finance/store";

export interface PaymentsDialogConfig
  extends
    DialogBodyConfig,
    Pick<BankTransactionsRequest, "line" | "person" | "name" | "question"> {
  /** These accounts' payments: their balance sensors. */
  accounts?: string[];
  /** Or every payment from `start` to `end`… */
  start?: string;
  end?: string;
  /** …of only this category… */
  category?: string;
  /** …or this kind. */
  kind?: TxKind;
  /** The chip to start on. */
  filter?: PaymentFilter;
  /** The search to start with. */
  search?: string;
}

/** Payments of accounts, of a period or behind an amount, newest first. */
@customElement("fibbers-finance-payments")
export class FibbersFinancePayments extends DialogBody<PaymentsDialogConfig> {
  @state() private _filter?: PaymentFilter;

  private _payments = new BridgeQuery(this, () =>
    this.config ? this._calls() : null,
  );

  private _search = new PaymentSearch(this, () => this._calls());

  private _calls(): PaymentCall[] {
    const c = this.config;
    if (c.accounts?.length) return c.accounts.map(accountCall);
    const { start, end, line, person, name, question } = c;
    return [
      [
        "bank_transactions",
        { start_date: start, end_date: end, line, person, name, question },
      ],
    ];
  }

  /** Accounts, a period, a line of the sum or a question: one is needed. */
  protected configProblem(config: PaymentsDialogConfig): string | null {
    const { accounts, start, line, question } = config;
    return accounts?.length || start || line || question
      ? null
      : "give `accounts`, `start` and `end`, `line` or `question`";
  }

  setConfig(config: PaymentsDialogConfig): void {
    super.setConfig(config);
    if (config.search) this._search.look(config.search, 0);
  }

  /** None: the dialog follows its query. */
  protected watched(): string[] {
    return [];
  }

  // The category and kind are picked here: not every bridge can.
  private _ofConfig(txs: TxItem[]): TxItem[] {
    const { category, kind } = this.config;
    const one = kind ? byKind(txs, kind) : txs;
    return category ? one.filter((tx) => tx.category === category) : one;
  }

  private _loaded(): TxItem[] {
    const pages = this._payments.values ?? [];
    return newestFirst(pages.map((p) => p.transactions));
  }

  private get _chip(): PaymentFilter {
    return this._filter ?? this.config.filter ?? "all";
  }

  private _page(): { shown: TxItem[]; more: boolean } {
    const found = this._ofConfig(this._search.matches(this._loaded()));
    return page(byFilter(found, this._chip), this.pages);
  }

  /** The search, the chips, then the payments under a heading per day. */
  protected content(): TemplateResult {
    return this.withQuery(this._payments, () => {
      const hl = this.hass;
      const { shown, more } = this._page();
      const older = this._payments.values?.some((p) => p.has_more);
      return html`${this._searchField()}${this._chips()}${
        shown.length
          ? paymentList(hl, shown, (tx) =>
              this.openOver("change-category", changeCategory(hl, tx)),
            )
          : this.empty(t(hl, "money.payments.none"))
      }${
        older && !more
          ? html`<p class="m-0 text-[14px] leading-normal text-ink2">
              ${t(hl, "money.payments.older")}
            </p>`
          : nothing
      }`;
    });
  }

  // A list of one page is read faster than it is searched.
  private _searchField(): TemplateResult | typeof nothing {
    const long = this._ofConfig(this._loaded()).length > PAGE_SIZE;
    if (!long && !this._search.text) return nothing;
    return searchField(this.hass, this._search.text, (text) => {
      this._search.look(text);
      this.pages = 0;
    });
  }

  // One kind of payment, or those behind one amount, need no choice.
  private _chips(): TemplateResult | typeof nothing {
    const hl = this.hass;
    const { kind, line, question } = this.config;
    if (kind || line || question) return nothing;
    return chips<PaymentFilter>(
      PAYMENT_FILTERS.map((f) => ({
        value: f,
        label: t(hl, `money.payments.filter.${f}`),
      })),
      this._chip,
      (f) => {
        this._filter = f;
        this.pages = 0;
      },
      t(hl, "money.payments.filter_label"),
    );
  }

  /** The next 25, when there are more. */
  protected footer(): TemplateResult | null {
    if (!this._page().more) return null;
    return actionButton(
      t(this.hass, "money.dialog.more_n"),
      () => {
        this.pages += 1;
      },
      "w-full",
    );
  }
}
