/* What fibbers-agreements and fibbers-expense share: the hass and config wiring, the
 * model read once per render and the category names. */
import { LitElement, css, html, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import type { HomeAssistant } from "@/types/home-assistant";

import { readFinance, type FinanceConfig, type FinanceModel } from "./model";

/** Base class: subclasses implement `body(m)` and their own static card API. */
export abstract class MoneyCard<
  C extends FinanceConfig = FinanceConfig,
> extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected config!: C;

  _theme = new ThemeController(this);

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
    `,
  ];

  setConfig(config: C): void {
    if (!config) throw new Error("fibbers finance: config required");
    this.config = config;
  }

  protected abstract body(m: FinanceModel): TemplateResult;

  render(): TemplateResult {
    if (!this.config || !this.hass) return html``;
    return this.body(readFinance(this.hass, this.config));
  }

  getGridOptions(): { columns: string | number; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}

/** The Dutch/English name of a budget category. */
export const catName = (hl: unknown, key: string): string => {
  const name = t(hl, `finance.cat.${key}`);
  return name === `finance.cat.${key}` ? key.replace(/_/g, " ") : name;
};
