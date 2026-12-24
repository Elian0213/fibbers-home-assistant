/* ================================================================== *
 * fibbers-finance-payments — a list of payments, newest first under a
 * heading per day, each with what it was, the account and the amount in
 * cents; 25 at a time, with chips for money out, money in and transfers,
 * and a search field for a longer list. Either one or more accounts'
 * payments (`transactions`, any user), or (`bank_transactions`, admin only)
 * every payment between two days, those in one line of the day budget's sum
 * or those behind a question. With `period` everything of one pay period
 * (`money_flow`, any user), a move between two accounts once.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";

import {
  isUnknownCommand,
  type BankTransactionsRequest,
  type FlowItem,
  type TxItem,
  type TxKind,
} from "../bank-api";
import { page, PAGE_SIZE } from "../finance/dialog";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { FlowPages } from "../finance/flow-pages";
import {
  flowAmount,
  flowLabel,
  flowTitle,
  flowTone,
  flowWhere,
} from "../finance/flows";
import { day } from "../finance/format";
import {
  actionButton,
  chips,
  iconSearch,
  paymentList,
  row,
  searchField,
  sectionNote,
} from "../finance/parts";
import {
  accountCall,
  byDay,
  byFilter,
  canChange,
  changeCategory,
  newestFirst,
  PAYMENT_FILTERS,
  PaymentSearch,
  type PaymentCall,
  type PaymentFilter,
} from "../finance/payments";
import { TYPING_MS } from "../finance/preview";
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
  /** Which pay period of the Past page this is: 0 the running one, -1 the one before. */
  period?: number;
  /** The chip to start on. */
  filter?: PaymentFilter;
  /** The search to start with. */
  search?: string;
}

const FLOW = {
  all: "all",
  out: "out",
  in: "in",
  transfers: "moved",
} as const satisfies Record<PaymentFilter, string>;

/** Payments of accounts, of a period or behind an amount, newest first. */
@customElement("fibbers-finance-payments")
export class FibbersFinancePayments extends DialogBody<PaymentsDialogConfig> {
  @state() private _filter?: PaymentFilter;

  private _payments = new BridgeQuery(this, () =>
    this.config && !this._ofPeriod ? this._calls() : null,
  );

  private _search = new PaymentSearch(this, () =>
    this._ofPeriod ? [] : this._calls(),
  );

  // Of a pay period the bridge filters and searches, a page at a time.
  private _flow = new FlowPages(
    this,
    () =>
      this._ofPeriod
        ? {
            flow: this.config.kind ? "out" : FLOW[this._chip],
            period: this.config.period,
            ...(this._asked ? { search: this._asked } : {}),
          }
        : null,
    PAGE_SIZE,
  );

  /** What the bridge looks for in a pay period; it follows the typing. */
  @state() private _asked = "";

  @state() private _typed = "";

  private _timer?: ReturnType<typeof setTimeout>;

  // The payments of one category still come with their days.
  private get _ofPeriod(): boolean {
    return this.config?.period != null && !this.config.category;
  }

  /** A search that was typed isn't asked any more. */
  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this._timer);
  }

  private _calls(): PaymentCall[] {
    const c = this.config;
    if (c.accounts?.length) return c.accounts.map(accountCall);
    const { start, end, category, kind, line, person, name, question } = c;
    return [
      [
        "bank_transactions",
        {
          start_date: start,
          end_date: end,
          category,
          kind,
          line,
          person,
          name,
          question,
        },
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

  private _loaded(): TxItem[] {
    const pages = this._payments.values ?? [];
    return newestFirst(pages.map((p) => p.transactions));
  }

  private get _chip(): PaymentFilter {
    return this._filter ?? this.config.filter ?? "all";
  }

  private _page(): { shown: TxItem[]; more: boolean } {
    const found = this._search.matches(this._loaded());
    return page(byFilter(found, this._chip), this.pages);
  }

  /** The search, the chips, then the payments under a heading per day. */
  protected content(): TemplateResult {
    if (this._ofPeriod) return this._period();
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

  // ---- one pay period -----------------------------------------------------

  private _period(): TemplateResult {
    const hl = this.hass;
    const { rows, error } = this._flow;
    if (error && !rows)
      return this.error(
        isUnknownCommand(error)
          ? t(hl, "money.state.old_bridge")
          : error.message,
        () => this._flow.retry(),
      );
    return html`${iconSearch(hl, this._typed, (text) => {
      this._typed = text;
      clearTimeout(this._timer);
      this._timer = setTimeout(() => {
        this._asked = text.trim();
      }, TYPING_MS);
    })}${this._chips()}${
      rows
        ? this._days(rows)
        : html`<div role="status" aria-busy="true">
            ${sectionNote(t(hl, "money.state.loading"))}
          </div>`
    }`;
  }

  private _days(rows: FlowItem[]): TemplateResult {
    const hl = this.hass;
    if (!rows.length) return this.empty(t(hl, "money.payments.none"));
    return html`<div>
      ${byDay(rows).map(
        ({ date, payments }) =>
          html`<section class="pt-3 first:pt-0">
            <h3
              class="m-0 border-b border-line pb-1.5 text-[13px] font-semibold text-ink2"
            >
              ${day(hl, date)}
            </h3>
            ${payments.map((item) => this._item(item))}
          </section>`,
      )}
    </div>`;
  }

  private _item(item: FlowItem): TemplateResult {
    const hl = this.hass;
    const { savings, from, to } = item;
    let what = flowLabel(hl, item).text;
    if (item.question) what = t(hl, "money.payments.no_category");
    else if (item.flow === "out" && item.amount > 0)
      what = t(hl, "money.payments.kind.reimbursement");
    const where =
      savings && from && to
        ? t(hl, "money.flow_list.from_to", { from, to })
        : flowWhere({ ...item, time: null });
    const count = item.count ?? 1;
    const times = count > 1 ? t(hl, "money.flow_list.times", { count }) : "";
    const change = item.flow === "out" && canChange(hl, item);
    return row(flowTitle(hl, item), flowAmount(hl, item), {
      sub: [what, where, times].filter(Boolean).join(", "),
      tone: flowTone(item),
      end: change ? "open" : "none",
      onTap: change
        ? () => this.openOver("change-category", changeCategory(hl, item))
        : undefined,
    });
  }

  // A list of one page is read faster than it is searched.
  private _searchField(): TemplateResult | typeof nothing {
    const long = this._loaded().length > PAGE_SIZE;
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
    if (this._ofPeriod ? !this._flow.more : !this._page().more) return null;
    return actionButton(
      t(this.hass, "money.dialog.more_n"),
      () => {
        if (this._ofPeriod) this._flow.loadMore();
        else this.pages += 1;
      },
      "w-full",
    );
  }
}
