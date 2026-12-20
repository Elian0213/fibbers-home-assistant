/* ================================================================== *
 * bank-card — the base of the cards that read fibbers-bridge's bank API
 * instead of the finance package's helpers: same shell, theme and grid as
 * MoneyCard, but no `readFinance` per render, and the bridge sensors to watch
 * for a bank sync follow the card's `bank` prefix.
 * ================================================================== */
import { html, type TemplateResult } from "lit";

import { cardShell } from "@shared/shells";

import type { BankQueryOptions } from "./bank-api";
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

  /** Controller options: refetch when this bank's wallet or payday sensor changes. */
  protected bankOpts(): BankQueryOptions {
    const ids = (): string[] => {
      const p = this.config?.bank || "bank";
      return [`sensor.${p}_wallet_today`, `sensor.${p}_next_payday`];
    };
    // A getter, so a later setConfig (another prefix) is picked up.
    return {
      get watch() {
        return ids();
      },
    };
  }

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
