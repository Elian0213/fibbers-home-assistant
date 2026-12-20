/* ================================================================== *
 * sensor-card — the base of the finance cards that read one of
 * fibbers-bridge's household sensors (day budget, money health, savings
 * history) from its attributes, without websocket calls. Same shell, theme
 * and grid as MoneyCard; it re-renders only when that sensor changes, and
 * says so while hass is loading or the sensor is missing or unavailable.
 * ================================================================== */
import { html, type PropertyValues, type TemplateResult } from "lit";

import { hassChanged } from "@shared/hass-gate";
import { t } from "@shared/i18n";
import { cardShell } from "@shared/shells";
import type { HassEntity } from "@/types/home-assistant";

import { bankNotice } from "./bank-views";
import type { FinanceConfig } from "./model";
import { heading, MoneyCard } from "./money-card";

/** Config keys every household-sensor card accepts. */
export interface SensorCardConfig extends FinanceConfig {
  /** The sensor to read; each card has its own default. */
  entity?: string;
  title?: string;
  icon?: string;
}

/** Base class: subclasses implement `content(st)`. */
export abstract class SensorCard<
  C extends SensorCardConfig = SensorCardConfig,
> extends MoneyCard<C> {
  /** The sensor read when the config names none. */
  protected abstract readonly defaultEntity: string;

  /** The heading icon of the notices (loading, missing, unavailable). */
  protected abstract readonly defaultIcon: string;

  /** The translation key of the card's default title. */
  protected abstract readonly titleKey: string;

  /** The card's content for an available sensor. */
  protected abstract content(st: HassEntity): TemplateResult;

  /** The sensor this card reads. */
  protected entityId(): string {
    return this.config?.entity || this.defaultEntity;
  }

  /** The configured title, or the card's translated default. */
  protected cardTitle(): string {
    return this.config.title || t(this.hass, this.titleKey);
  }

  /** Re-render for the sensor (and language, theme, config), not every hass. */
  protected shouldUpdate(changed: PropertyValues): boolean {
    return hassChanged(changed, this.hass, [this.entityId()]);
  }

  // MoneyCard's abstract hook; render() below skips it so no model is read.
  protected body(): TemplateResult {
    return html``;
  }

  private _notice(text: string): TemplateResult {
    return html`${heading(this.config.icon || this.defaultIcon, this.cardTitle())}
    ${bankNotice(text)}`;
  }

  render(): TemplateResult {
    if (!this.config) return html``;
    const hl = this.hass;
    const id = this.entityId();
    const st = hl?.states[id];
    let inner: TemplateResult;
    if (!hl || st?.state === "unknown")
      inner = this._notice(t(hl, "finance.bank.loading"));
    else if (!st) inner = this._notice(t(hl, "money.missing", { entity: id }));
    else if (st.state === "unavailable")
      inner = this._notice(t(hl, "common.not_available"));
    else inner = this.content(st);
    return cardShell(inner, { pad: "lg", cls: "grid gap-3.5" });
  }
}
