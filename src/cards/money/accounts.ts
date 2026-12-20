/* ================================================================== *
 * fibbers-accounts — fibbers-bridge's accounts: balances per bank, the radio
 * group that picks the savings-goal account (`bank_set_savings_account`) and
 * the latest transactions per day with an account filter.
 *
 *   type: custom:fibbers-accounts
 *   limit: 20
 *   show_accounts: true
 *   show_transactions: true
 *
 * Pure helpers: accounts-model.ts; templates: accounts-views.ts.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  accountFilter,
  allAccounts,
  goalKey,
  groupByDay,
  savingsChoices,
  txLimit,
} from "./accounts-model";
import {
  accountsList,
  goalRadios,
  transactionsSection,
} from "./accounts-views";
import { BankQuery, setSavingsAccount } from "./bank-api";
import { BankCard, type BankCardConfig } from "./bank-card";
import { queryNotice } from "./bank-views";
import { isoDay } from "./model";
import { heading } from "./money-card";

export interface AccountsConfig extends BankCardConfig {
  title?: string;
  /** Transactions shown (default 20). */
  limit?: number;
  show_accounts?: boolean;
  show_transactions?: boolean;
}

const SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "limit", selector: { number: { min: 5, max: 100, mode: "box" } } },
  { name: "show_accounts", selector: { boolean: {} } },
  { name: "show_transactions", selector: { boolean: {} } },
];

/** Balances, the savings-goal account and the latest transactions. */
@customElement("fibbers-accounts")
export class FibbersAccounts extends BankCard<AccountsConfig> {
  static getStubConfig(): AccountsConfig {
    return { type: "custom:fibbers-accounts" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  @state() private _account = "all";

  /** The goal account picked here, shown while the bridge saves it. */
  @state() private _picked = "";

  @state() private _busy = false;

  private _accounts = new BankQuery(
    this,
    () => (this.config ? ["bank_accounts", this.entry()] : null),
    this.bankOpts(),
  );

  private _tx = new BankQuery(
    this,
    () =>
      this.config && this.config.show_transactions !== false
        ? [
            "bank_transactions",
            {
              ...this.entry(),
              limit: txLimit(this.config.limit),
              account: this._account === "all" ? undefined : this._account,
            },
          ]
        : null,
    this.bankOpts(),
  );

  private async _pickGoal(key: string): Promise<void> {
    const hl = this.hass;
    if (!hl || this._busy || !this._accounts.value) return;
    const name =
      allAccounts(this._accounts.value).find((a) => a.key === key)?.name ?? key;
    this._picked = key;
    this._busy = true;
    try {
      await setSavingsAccount(hl, key);
      showToast({
        hass: hl,
        message: t(hl, "finance.accounts.goal_saved", { name }),
      });
    } catch (e) {
      showToast({
        hass: hl,
        message: e instanceof Error ? e.message : String(e),
      });
    } finally {
      this._busy = false;
    }
  }

  private _goal(): TemplateResult | typeof nothing {
    const r = this._accounts.value!;
    const choices = savingsChoices(r);
    if (!choices.length) return nothing;
    // While saving (and until the refetch lands) show the pick, not the old flag.
    const selected =
      this._busy || this._accounts.loading ? this._picked : goalKey(r);
    return goalRadios(this.hass, {
      choices,
      selected: selected || goalKey(r),
      busy: this._busy,
      onPick: (key) => {
        this._pickGoal(key);
      },
    });
  }

  private _transactions(): TemplateResult {
    const hl = this.hass;
    const txs = this._tx.value?.transactions;
    return transactionsSection(hl, {
      filter: accountFilter(
        this._accounts.value!,
        t(hl, "finance.accounts.all"),
      ),
      account: this._account,
      onFilter: (key) => {
        this._account = key;
      },
      days: txs ? groupByDay(txs) : null,
      notice: queryNotice(hl, this._tx),
      today: isoDay(new Date()),
    });
  }

  private _body(): unknown {
    const c = this.config;
    const hl = this.hass;
    const notice = queryNotice(hl, this._accounts);
    if (notice) return notice;
    return html`${
      c.show_accounts !== false
        ? html`${accountsList(hl, this._accounts.value!)} ${this._goal()}`
        : nothing
    }
    ${c.show_transactions !== false ? this._transactions() : nothing}`;
  }

  /** The heading and the card body. */
  protected content(): TemplateResult {
    return html`${heading(
      "solar:card-bold-duotone",
      this.config.title || t(this.hass, "finance.accounts.title"),
    )}
    ${this._body()}`;
  }
}
