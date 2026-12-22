/* ================================================================== *
 * money-card — what fibbers-agreements and fibbers-expense share: the hass
 * and config wiring, the model read once per render, category names and the
 * card heading.
 * ================================================================== */
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cardShell } from "@shared/shells";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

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
    return cardShell(this.body(readFinance(this.hass, this.config)), {
      pad: "lg",
      cls: "grid gap-3.5",
    });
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

/** A card heading: icon, title, optional right-hand content. */
export const heading = (
  icon: string,
  title: string,
  right: unknown = nothing,
): TemplateResult =>
  html`<div class="flex items-center gap-2.5">
    <span
      class="flex h-8 w-8 flex-none items-center justify-center rounded-[10px] bg-card2 text-ink2"
    >
      <fib-icon
        class="h-[18px] w-[18px] [--mdc-icon-size:18px]"
        icon=${icon}
      ></fib-icon>
    </span>
    <span class="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink"
      >${title}</span
    >
    ${right}
  </div>`;
