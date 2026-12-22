/* ================================================================== *
 * fibbers-transactions — the newest payments of the bank accounts, per
 * day, from the payments each balance sensor carries
 * (`recent_transactions`, the newest 25 per account), with chips for one
 * account, money in or transfers. The search also asks the bridge, which
 * looks further back. An admin can tap a payment to change its category;
 * "Show all payments" opens the payments dialog for the same accounts.
 *
 *   type: custom:fibbers-transactions
 *   accounts:              # optional; else every balance sensor
 *     - { name: Joint, entity: sensor.examplebank_joint_balance }
 *   limit: 8
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { TxItem } from "./bank-api";
import {
  accountRefs,
  accountsProblem,
  type AccountRef,
} from "./finance/bank-sensors";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import {
  actionButton,
  cardTitle,
  chips,
  paymentList,
  searchField,
  type Chip,
} from "./finance/parts";
import {
  accountCall,
  byFilter,
  changeCategory,
  newestFirst,
  PaymentSearch,
  readTxItems,
  type PaymentFilter,
} from "./finance/payments";

export interface TransactionsConfig extends FinanceCardConfig {
  accounts?: AccountRef[];
  /** Payments shown (default 8); a sensor carries 25 per account at most. */
  limit?: number;
}

const SCHEMA = [
  { name: "accounts", selector: { object: {} } },
  { name: "limit", selector: { number: { min: 1, max: 25, mode: "box" } } },
];

// What one balance sensor carries; older configs may ask for more.
const MOST = 25;

/** Every account, one account (by index), money in or transfers. */
type Choice = "all" | "in" | "transfers" | `account-${number}`;

/** The newest payments, with chips and a search field. */
@customElement("fibbers-transactions")
export class FibbersTransactions extends FinanceCard<TransactionsConfig> {
  protected readonly grid = { rows: 8 };

  @state() private _choice: Choice = "all";

  private _search = new PaymentSearch(this, () =>
    this._picked(this._accounts()).accounts.map((a) => accountCall(a.entity)),
  );

  static getStubConfig(): TransactionsConfig {
    return { type: "custom:fibbers-transactions" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** `accounts` a list, `limit` a positive number. */
  protected configProblem(config: TransactionsConfig): string | null {
    const accounts = accountsProblem(config.accounts);
    if (accounts) return accounts;
    const n = config.limit;
    if (n != null && !(Number.isInteger(n) && n >= 1))
      return "`limit` must be a positive whole number";
    return null;
  }

  private _accounts(): AccountRef[] {
    return accountRefs(this.hass, this.config.accounts);
  }

  /** The balance sensors: they carry the payments. */
  protected watched(): string[] {
    return this._accounts().map((a) => a.entity);
  }

  // The chosen accounts, and the kind filter the choice stands for.
  private _picked(accounts: AccountRef[]): {
    accounts: AccountRef[];
    filter: PaymentFilter;
  } {
    const choice = this._choice;
    if (choice.startsWith("account-")) {
      const one = accounts[Number(choice.slice(8))];
      if (one) return { accounts: [one], filter: "all" };
    }
    if (choice === "in" || choice === "transfers")
      return { accounts, filter: choice };
    return { accounts, filter: "all" };
  }

  private _payments(accounts: AccountRef[], filter: PaymentFilter): TxItem[] {
    const states = this.hass?.states ?? {};
    const loaded = newestFirst(
      accounts.map((a) =>
        readTxItems(states[a.entity]?.attributes.recent_transactions),
      ),
    );
    return byFilter(this._search.matches(loaded), filter).slice(
      0,
      Math.min(MOST, this.config.limit ?? 8),
    );
  }

  /** Chips, search, the payments and the way to all of them. */
  protected content(): TemplateResult {
    const accounts = this._accounts();
    return this.withAccounts(accounts, () => {
      const hl = this.hass;
      const picked = this._picked(accounts);
      const shown = this._payments(picked.accounts, picked.filter);
      return html`${cardTitle(t(hl, "money.transactions.title"))}
        ${this._chips(accounts)}
        ${searchField(hl, this._search.text, (text) => this._search.look(text))}
        ${
          shown.length
            ? paymentList(hl, shown, (tx) =>
                openFinanceDialog(
                  this,
                  "change-category",
                  changeCategory(hl, tx),
                ),
              )
            : this.empty(t(hl, "money.transactions.none"))
        }
        <div>
          ${actionButton(
            t(hl, "money.transactions.all"),
            () => this._openAll(picked.accounts, picked.filter),
            "w-full @[720px]:w-auto",
          )}
        </div>`;
    });
  }

  private _chips(accounts: AccountRef[]): TemplateResult {
    const hl = this.hass;
    const perAccount = accounts.map((a, i): Chip<Choice> => ({
      value: `account-${i}`,
      label: a.name,
    }));
    return chips<Choice>(
      [
        { value: "all", label: t(hl, "money.payments.filter.all") },
        ...(accounts.length > 1 ? perAccount : []),
        { value: "in", label: t(hl, "money.payments.filter.in") },
        { value: "transfers", label: t(hl, "money.payments.filter.transfers") },
      ],
      this._choice,
      (choice) => {
        this._choice = choice;
        this._search.restart();
      },
      t(hl, "money.payments.filter_label"),
    );
  }

  private _openAll(accounts: AccountRef[], filter: PaymentFilter): void {
    openFinanceDialog(this, "payments", {
      title: t(this.hass, "money.categories.payments"),
      subtitle: accounts.map((a) => a.name).join(", "),
      params: {
        accounts: accounts.map((a) => a.entity),
        filter,
        search: this._search.text.trim(),
      },
    });
  }
}
