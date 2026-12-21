/* ================================================================== *
 * bank-card — the base of the cards that read fibbers-bridge's bank API
 * instead of the finance package's helpers: same shell, theme and grid as
 * MoneyCard, but no `readFinance` per render. Their queries run through
 * finance/store.ts, which fetches again after a bank sync.
 * ================================================================== */
import { html, type TemplateResult } from "lit";

import { cardShell } from "@shared/shells";

import type { FinanceConfig } from "./model";
import { MoneyCard } from "./money-card";

/** Config keys every bank-API card accepts. */
export interface BankCardConfig extends FinanceConfig {
  /** One bank config entry of fibbers-bridge; the first when omitted. */
  entry_id?: string;
}

/** Base class: subclasses implement `content()`. */
export abstract class BankCard<
  C extends BankCardConfig = BankCardConfig,
> extends MoneyCard<C> {
  protected abstract content(): TemplateResult;

  /** `entry_id` when set, so queries for the default bank share one cache key. */
  protected entry(): { entry_id?: string } {
    return this.config?.entry_id ? { entry_id: this.config.entry_id } : {};
  }

  // MoneyCard's abstract hook; render() below skips it so no model is read.
  protected body(): TemplateResult {
    return this.content();
  }

  render(): TemplateResult {
    if (!this.config || !this.hass) return html``;
    return cardShell(this.content(), { pad: "lg", cls: "grid gap-3.5" });
  }
}
