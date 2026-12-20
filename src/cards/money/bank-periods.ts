/* ================================================================== *
 * fibbers-bank-periods — the last salary periods from fibbers-bridge's
 * `bank_periods` as a table: start, days, income, fixed, variable, per day
 * and saved. Per day is checked against the daily budget the running period
 * started with (`bank_budget`, goal mode only).
 *
 *   type: custom:fibbers-bank-periods
 *   count: 6
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { BankQuery } from "./bank-api";
import { BankCard, type BankCardConfig } from "./bank-card";
import { periodCount, periodLines } from "./bank-periods-rows";
import { periodsTable } from "./bank-periods-views";
import { bankNotice, queryNotice } from "./bank-views";
import { heading } from "./money-card";

export interface BankPeriodsConfig extends BankCardConfig {
  title?: string;
  /** How many periods, 1 … 13 (default 6). */
  count?: number;
}

const SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "count", selector: { number: { min: 1, max: 13, mode: "slider" } } },
];

/** Income, fixed, variable, per day and saved for each recent salary period. */
@customElement("fibbers-bank-periods")
export class FibbersBankPeriods extends BankCard<BankPeriodsConfig> {
  static getStubConfig(): BankPeriodsConfig {
    return { type: "custom:fibbers-bank-periods", count: 6 };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _periods = new BankQuery(
    this,
    () =>
      this.config
        ? [
            "bank_periods",
            { ...this.entry(), count: periodCount(this.config.count) },
          ]
        : null,
    this.bankOpts(),
  );

  // Only for the daily budget the per-day column is checked against.
  private _budget = new BankQuery(
    this,
    () => (this.config ? ["bank_budget", this.entry()] : null),
    this.bankOpts(),
  );

  private _body(): unknown {
    const hl = this.hass;
    const notice = queryNotice(hl, this._periods);
    if (notice) return notice;
    const { periods } = this._periods.value!;
    if (!periods.length) return bankNotice(t(hl, "finance.periods.empty"));
    const budget = this._budget.value?.goal?.daily_budget_at_start;
    return periodsTable(hl, periodLines(periods, budget), budget);
  }

  /** The heading and the card body. */
  protected content(): TemplateResult {
    return html`${heading(
      "solar:calendar-bold-duotone",
      this.config.title || t(this.hass, "finance.periods.title"),
    )}
    ${this._body()}`;
  }
}
