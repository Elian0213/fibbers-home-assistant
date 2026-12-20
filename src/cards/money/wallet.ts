/* ================================================================== *
 * fibbers-wallet — what is left to spend today and this week, from
 * fibbers-bridge's `bank_budget`: the one big number with a thin bar, a list
 * (this week, the daily budget from tomorrow, next week's budget, the next
 * payday, a link to the accounts page) and this week's spending per day
 * against the daily budget (`bank_query` grouped by day).
 *
 * The element is wiring only; templates in wallet-views.ts, maths in
 * wallet-math.ts.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { navigate } from "@shared/util";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { BankQuery } from "./bank-api";
import { BankCard, type BankCardConfig } from "./bank-card";
import { bankNotice, queryNotice } from "./bank-views";
import { heading } from "./money-card";
import { FIXED_CATEGORIES } from "./model";
import { bridgeToday } from "./bank-format";
import { weekBars, weekRange } from "./wallet-math";
import { walletHero, walletRows, weekChart } from "./wallet-views";

export interface WalletConfig extends BankCardConfig {
  title?: string;
  icon?: string;
  /** Dashboard path of the accounts view; the link row is hidden without it. */
  accounts_path?: string;
  /** Hide the Mon–Sun bars. */
  hide_chart?: boolean;
}

const SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "accounts_path", selector: { text: {} } },
  { name: "hide_chart", selector: { boolean: {} } },
  {
    type: "expandable",
    name: "",
    title: "Bank",
    schema: [
      { name: "bank", selector: { text: {} } },
      { name: "entry_id", selector: { text: {} } },
      {
        name: "fixed_categories",
        selector: {
          select: {
            multiple: true,
            custom_value: true,
            options: FIXED_CATEGORIES,
          },
        },
      },
    ],
  },
];

/** Left to spend today and this week, from fibbers-bridge. */
@customElement("fibbers-wallet")
export class FibbersWallet extends BankCard<WalletConfig> {
  static getStubConfig(): WalletConfig {
    return { type: "custom:fibbers-wallet" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _budget = new BankQuery(
    this,
    () => ["bank_budget", this.entry()],
    this.bankOpts(),
  );

  // Waits for the budget: the week and the bridge's today come from it.
  private _week = new BankQuery(
    this,
    () => {
      const b = this._budget.value;
      if (!b?.wallet_week || this.config?.hide_chart) return null;
      return [
        "bank_query",
        {
          ...this.entry(),
          range: weekRange(b.wallet_week, bridgeToday(b.period)),
          group_by: ["day"],
          exclude_categories: this.config.fixed_categories ?? FIXED_CATEGORIES,
        },
      ];
    },
    this.bankOpts(),
  );

  private _navigate = (e: Event): void => {
    const path = this.config.accounts_path;
    if (!path || /^[a-z]+:/i.test(path)) return; // external URLs open normally
    e.preventDefault();
    navigate(path);
  };

  private _chart(): TemplateResult | string {
    const b = this._budget.value;
    // The query stops on hide_chart but keeps its last value.
    const rows = this.config.hide_chart ? undefined : this._week.value?.rows;
    if (!b?.wallet_week || !b.wallet_today || !rows) return "";
    const today = bridgeToday(b.period);
    return weekChart(
      this.hass,
      weekBars(rows, b.wallet_week.week_start, today, b.period),
      b.wallet_today.daily_budget,
    );
  }

  private _main(): TemplateResult {
    const hl = this.hass;
    const notice = queryNotice(hl, this._budget);
    if (notice) return notice;
    const b = this._budget.value!;
    if (!b.wallet_today) return bankNotice(t(hl, "finance.wallet.no_budget"));
    return html`${walletHero(hl, b.wallet_today)}
    ${walletRows(hl, {
      today: b.wallet_today,
      week: b.wallet_week,
      period: b.period,
      bridgeToday: bridgeToday(b.period),
      accountsPath: this.config.accounts_path,
      onNavigate: this._navigate,
    })}
    ${this._chart()}`;
  }

  /** Heading, then the wallet, or a notice while there is no budget. */
  protected content(): TemplateResult {
    const c = this.config;
    return html`${heading(
      c.icon || "solar:wallet-money-bold-duotone",
      c.title || t(this.hass, "finance.wallet.title"),
    )}
    ${this._main()}`;
  }
}
