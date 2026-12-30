/* A list of payments, newest first under a heading per day, each with what it was, the
 * account and the amount in cents; 25 at a time, with tabs for money out, money in and
 * transfers, and a search field for a longer list. Either one or more accounts' payments
 * (`transactions`, any user), or (`bank_transactions`, admin only) every payment between
 * two days, those in one line of the day budget's sum or those behind a question. With
 * `period` everything of one pay period (`money_flow`, any user), a move between two
 * accounts once. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { mark, type Mark } from "@/foundation/mark";
import { registerElement } from "@core/register";
import { t } from "@shared/i18n";

import {
  isUnknownCommand,
  type BankTransactionsRequest,
  type FlowItem,
  type TxItem,
  type TxKind,
} from "../bank-api";
import { page, PAGE_SIZE } from "../lib/dialog";
import {
  DialogBody,
  openFinanceDialog,
  type DialogBodyConfig,
} from "../lib/dialog-body";
import { FlowPages } from "../lib/flow-pages";
import {
  flowAmount,
  flowLabel,
  flowTitle,
  flowTone,
  flowWhere,
} from "../lib/flows";
import { day, euros, signedEuros } from "../lib/format";
import {
  actionButton,
  iconSearch,
  paymentWhat,
  row,
  rowSection,
  searchField,
  sectionNote,
} from "../lib/parts";
import {
  accountCall,
  byDay,
  byFilter,
  incompleteUntil,
  spentIn,
  canChange,
  changeCategory,
  newestFirst,
  PAYMENT_FILTERS,
  PaymentSearch,
  type PaymentCall,
  type PaymentFilter,
} from "../lib/payments";
import { TYPING_MS } from "../lib/preview";
import { BridgeQuery } from "../lib/store";
import { tabs } from "../lib/tabs";

interface PaymentsDialogConfig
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
  /** What to start on. */
  filter?: PaymentFilter;
  search?: string;
}

const FLOW = {
  all: "all",
  out: "out",
  in: "in",
  transfers: "moved",
} as const satisfies Record<PaymentFilter, string>;

const PAYMENT_TONE: Record<TxKind, string> = {
  expense: "text-ink",
  income: "text-mint",
  reimbursement: "text-mint",
  transfer: "text-muted",
};

@registerElement("fibbers-finance-payments")
export class FibbersFinancePayments extends DialogBody<PaymentsDialogConfig> {
  @state() private _filter?: PaymentFilter;

  private _categories = new BridgeQuery(this, () => ["categories", {}]);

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
            flow: this.config.kind ? "out" : FLOW[this._tab],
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

  protected watched(): string[] {
    return [];
  }

  private _loaded(): TxItem[] {
    const pages = this._payments.values ?? [];
    return newestFirst(pages.map((p) => p.transactions));
  }

  private get _tab(): PaymentFilter {
    return this._filter ?? this.config.filter ?? "all";
  }

  private _page(): { shown: TxItem[]; more: boolean } {
    const found = this._search.matches(this._loaded());
    return page(byFilter(found, this._tab), this.pages);
  }

  protected content(): TemplateResult {
    if (this._ofPeriod) return this._period();
    return this.withQuery(this._payments, () => {
      const hl = this.hass;
      const { shown, more } = this._page();
      const older = this._payments.values?.some((p) => p.has_more);
      return html`${this._tabs()}${this._searchField()}${
        shown.length
          ? this._days(shown, more, (tx) => this._payment(tx))
          : this.empty(t(hl, "money.payments.none"))
      }${
        older && !more
          ? html`<p class="m-0 text-small leading-normal text-muted">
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
    return html`${this._tabs()}${iconSearch(hl, this._typed, (text) => {
      this._typed = text;
      clearTimeout(this._timer);
      this._timer = setTimeout(() => {
        this._asked = text.trim();
      }, TYPING_MS);
    })}${
      rows
        ? this._flowDays(rows)
        : html`<div role="status" aria-busy="true">
            ${sectionNote(t(hl, "money.state.loading"))}
          </div>`
    }`;
  }

  private _flowDays(rows: FlowItem[]): TemplateResult {
    return rows.length
      ? this._days(rows, this._flow.more, (item) => this._item(item))
      : this.empty(t(this.hass, "money.payments.none"));
  }

  // ---- the days -----------------------------------------------------------

  /** A list per day with what it cost, and at the end the earlier days when there are `more`. */
  private _days<T extends TxItem>(
    rows: T[],
    more: boolean,
    draw: (row: T) => TemplateResult,
  ): TemplateResult {
    const hl = this.hass;
    const days = byDay(rows);
    const cut = incompleteUntil(this._payments.values ?? []);
    // Of what was found the sum isn't that of the day.
    const spends =
      !this._asked &&
      !this._search.text.trim() &&
      (this._tab === "all" || this._tab === "out");
    return html`<div class="grid grid-cols-1 gap-5">
        ${days.map(({ date, payments }, i) => {
          const spent = spentIn(payments);
          // The last day can go on after this page, or in an account that has more.
          const whole = date > cut && (!more || i < days.length - 1);
          return rowSection(
            day(hl, date),
            spends && whole && spent < 0
              ? t(hl, "money.payments.spent", {
                  amount: signedEuros(hl, spent, true),
                })
              : "",
            payments.map(draw),
          );
        })}
      </div>
      ${
        more
          ? actionButton(
              t(hl, "money.payments.earlier"),
              () => {
                if (this._ofPeriod) this._flow.loadMore();
                else this.pages += 1;
              },
              "min-h-12! w-full",
            )
          : nothing
      }`;
  }

  private _line(
    tx: TxItem,
    title: string,
    amount: string,
    {
      sub,
      tone,
      look,
      moved = false,
    }: { sub: string; tone: string; look: Mark; moved?: boolean },
  ): TemplateResult {
    const hl = this.hass;
    // What was moved has no category, whatever its kind.
    const change = canChange(hl, tx) && !moved;
    return row(title, amount, {
      lead: mark(look),
      sub,
      tone,
      end: change ? "open" : "none",
      onTap: change
        ? () =>
            openFinanceDialog(this, "change-category", changeCategory(hl, tx))
        : undefined,
    });
  }

  private _payment(tx: TxItem): TemplateResult {
    const hl = this.hass;
    return this._line(tx, tx.title, signedEuros(hl, tx.amount, true), {
      sub: [paymentWhat(hl, tx), tx.account].filter(Boolean).join(", "),
      tone: PAYMENT_TONE[tx.kind],
      look: this._look(tx),
    });
  }

  /** The icon of its category, or for the rest what kind of payment it is. */
  private _look(tx: TxItem): Mark {
    if (tx.kind === "transfer") return { glyph: "moved", tone: "moved" };
    if (tx.kind !== "expense") return { glyph: "in", tone: "in" };
    const own = this._categories.value?.categories.find(
      (c) => c.key === tx.category,
    );
    return own?.icon ? { icon: own.icon, tone: "moved" } : { glyph: "out" };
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
    const moved = item.flow === "moved";
    const look: Mark = moved
      ? { glyph: "moved", tone: "moved" }
      : this._look(item);
    return this._line(item, flowTitle(hl, item), flowAmount(hl, item), {
      sub: [what, where, times].filter(Boolean).join(", "),
      tone: moved && !savings ? "text-muted" : flowTone(item),
      look: savings ? { glyph: "saved", tone: "saved" } : look,
      moved,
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
  private _tabs(): TemplateResult | typeof nothing {
    const hl = this.hass;
    const { kind, line, question } = this.config;
    if (kind || line || question) return nothing;
    const totals = this._flow.value?.totals;
    const amount: Partial<Record<PaymentFilter, string>> =
      this._ofPeriod && totals
        ? {
            out: signedEuros(hl, totals.out),
            in: signedEuros(hl, totals.in),
            transfers: euros(hl, totals.moved),
          }
        : {};
    return tabs<PaymentFilter>(
      PAYMENT_FILTERS.map((value) => ({
        value,
        label: t(hl, `money.payments.filter.${value}`),
        amount: amount[value],
        tone: value === "in" ? "text-mint" : undefined,
      })),
      this._tab,
      (picked) => {
        this._filter = picked;
        this.pages = 0;
      },
      t(hl, "money.payments.filter_label"),
    );
  }
}
