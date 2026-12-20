/* ================================================================== *
 * money-card — what every finance card shares: the hass/config wiring, the
 * model read once per render, and the small pieces they all draw (a budget bar
 * with a pace marker, a status chip, category names, section headings).
 * ================================================================== */
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cardShell } from "@shared/shells";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

import { readFinance, type FinanceConfig, type FinanceModel } from "./model";
import type { BudgetStatus } from "./period";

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

/** Tone class per status: accent on track, amber when tight, red when over. */
const STATUS_TONE: Record<BudgetStatus, { fill: string; text: string }> = {
  on_track: { fill: "bg-accent", text: "text-accenttx bg-accentbg" },
  tight: { fill: "bg-amber", text: "text-ambertx bg-amberbg" },
  over: { fill: "bg-red", text: "text-redtx bg-redbg" },
};

/** A small pill in a status tone: green on track, amber tight, red over. */
export const toneChip = (status: BudgetStatus, text: string): TemplateResult =>
  html`<span
    class="${cx(
      "inline-flex flex-none items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
      STATUS_TONE[status].text,
    )}"
    >${text}</span
  >`;

/** A small status pill ("Op schema", "Krap", "Over budget"). */
export const statusChip = (hl: unknown, status: BudgetStatus): TemplateResult =>
  toneChip(status, t(hl, `finance.status.${status}`));

/**
 * A budget bar: fill at `spent / budget`, a thin pace marker at the schedule
 * position, coloured by status.
 */
export function budgetBar(
  spent: number,
  budget: number,
  label: string,
  opts: { pace?: number; status?: BudgetStatus } = {},
): TemplateResult {
  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;
  const pace =
    opts.pace != null && budget > 0 ? (opts.pace / budget) * 100 : null;
  return html`<div
    class="relative h-2 w-full rounded-full bg-track"
    role="meter"
    aria-label=${label}
    aria-valuemin="0"
    aria-valuemax=${Math.round(budget)}
    aria-valuenow=${Math.round(Math.min(spent, budget))}
  >
    <div
      class="${cx(
        "h-full rounded-full",
        STATUS_TONE[opts.status || "on_track"].fill,
      )}"
      style="width:${pct}%"
    ></div>
    ${
      pace != null
        ? html`<span
            class="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded-full bg-ink"
            style="left:${Math.min(100, pace)}%"
            aria-hidden="true"
          ></span>`
        : nothing
    }
  </div>`;
}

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
