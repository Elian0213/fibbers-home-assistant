/* ================================================================== *
 * fibbers-budget — a bar per flexible category against its budget, with a pace
 * marker where spending should be by today; amber above the pace, red past the
 * budget, sorted by how much is at stake. Fixed costs fold into one "Vast ·
 * betaald" line. Under the bars: how "Vandaag mogelijk" is made up and the last
 * seven days against the day budget. Tapping a category opens the shops booked on
 * it this period and the agreement for it (fibbers-budget-sheet, budget-sheet.ts).
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { openModal } from "@core/body-sheet";
import "./budget-sheet";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  FINANCE_SCHEMA,
  dailyTotals,
  fmtEuro,
  type Category,
  type FinanceConfig,
  type FinanceModel,
} from "./model";
import {
  MoneyCard,
  budgetBar,
  catName,
  heading,
  statusChip,
} from "./money-card";
import { budgetStatus, schedule } from "./period";

export interface BudgetConfig extends FinanceConfig {
  /** Per category, the agreement shown in its sheet: `{ uitjes: "Max € 25 per week" }`. */
  agreements?: Record<string, string>;
}

const SCHEMA = [
  { name: "agreements", selector: { object: {} } },
  ...FINANCE_SCHEMA,
];

/** How far a category is past where it should be today (0 when on pace). */
const atStake = (c: Category, day: number, days: number): number =>
  Math.max(0, c.spent - schedule(c.budget, day, days));

/** Flexible categories against budget and pace, today's room and the last 7 days. */
@customElement("fibbers-budget")
export class FibbersBudget extends MoneyCard<BudgetConfig> {
  static getStubConfig(): BudgetConfig {
    return { type: "custom:fibbers-budget" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _open(c: Category): void {
    if (!this.hass || inEditor(this)) return;
    openModal({
      title: catName(this.hass, c.key),
      icon: "solar:wallet-money-bold-duotone",
      cards: [
        {
          ...this.config,
          type: "custom:fibbers-budget-sheet",
          category: c.key,
        },
      ],
      hass: this.hass,
      wide: false,
    });
  }

  private _row(m: FinanceModel, c: Category): TemplateResult {
    const hl = this.hass;
    const pace = schedule(c.budget, m.period.day, m.period.days);
    const status = budgetStatus(c.spent, c.budget, pace);
    const name = catName(hl, c.key);
    return html`<button
      type="button"
      class="${cx(
        "-mx-2 grid min-h-11 gap-1.5 rounded-[10px] px-2 py-1.5 text-left",
        pressable(),
      )}"
      aria-label=${`${name}: ${fmtEuro(hl, c.spent)} / ${fmtEuro(hl, c.budget)}`}
      @click=${() => this._open(c)}
    >
      <span class="flex items-baseline gap-2 text-[13px]">
        <span class="min-w-0 flex-1 truncate text-ink">${name}</span>
        <span class="tabular-nums text-ink2"
          >${fmtEuro(hl, c.spent)}
          <span class="text-muted">/ ${fmtEuro(hl, c.budget)}</span></span
        >
      </span>
      ${budgetBar(c.spent, c.budget, name, { pace, status })}
    </button>`;
  }

  private _week(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const days = dailyTotals(
      m.flex.flatMap((c) => c.transactions),
      m.now,
      7,
    );
    const top = Math.max(m.dayBudget, ...days.map((d) => d.total), 1);
    const lang = hl?.locale?.language || "nl";
    const line = m.dayBudget > 0 ? (m.dayBudget / top) * 100 : null;
    return html`<div class="grid gap-1.5">
      <div class="text-[11px] font-medium text-muted">
        ${t(hl, "finance.last_7_days")}
      </div>
      <div class="relative flex h-24 items-end gap-1.5" role="list">
        ${
          line != null
            ? html`<span
                class="absolute inset-x-0 border-t border-dashed border-muted"
                style="bottom:${line}%"
                aria-hidden="true"
              ></span>`
            : nothing
        }
        ${days.map(
          (d) =>
            html`<div
              class="flex h-full flex-1 flex-col justify-end"
              role="listitem"
              aria-label=${`${d.date.toLocaleDateString(lang, { weekday: "long" })}: ${fmtEuro(hl, d.total)}`}
            >
              <div
                class="${cx(
                  "min-h-[2px] rounded-t-[4px]",
                  d.total > m.dayBudget ? "bg-amber" : "bg-accent",
                )}"
                style="height:${(d.total / top) * 100}%"
              ></div>
            </div>`,
        )}
      </div>
      <div class="flex gap-1.5 text-center text-[10px] text-muted">
        ${days.map(
          (d) =>
            html`<span class="flex-1"
              >${d.date
                .toLocaleDateString(lang, { weekday: "short" })
                .replace(".", "")}</span
            >`,
        )}
      </div>
    </div>`;
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const rows = m.flex
      .filter((c) => c.budget > 0 || c.spent > 0)
      .sort(
        (a, b) =>
          atStake(b, m.period.day, m.period.days) -
            atStake(a, m.period.day, m.period.days) || b.budget - a.budget,
      );
    const line = (label: string, value: string, strong = false) =>
      html`<div
        class="flex justify-between text-[13px] ${
          strong ? "font-semibold text-ink" : "text-ink2"
        }"
      >
        <span>${label}</span><span class="tabular-nums">${value}</span>
      </div>`;
    return html`
      ${heading(
        "solar:chart-2-bold-duotone",
        t(hl, "finance.budget"),
        statusChip(hl, m.status),
      )}
      <div class="text-[12px] text-ink2">
        ${t(hl, "finance.days_to_payday", { count: m.period.daysLeft })}
      </div>
      <div class="grid gap-1">${rows.map((c) => this._row(m, c))}</div>
      <div
        class="flex items-center gap-2 rounded-[10px] bg-card2 px-3 py-2 text-[13px]"
      >
        <fib-icon
          class="h-4 w-4 flex-none text-accent [--mdc-icon-size:16px]"
          icon="solar:check-circle-bold-duotone"
        ></fib-icon>
        <span class="flex-1 text-ink">${t(hl, "finance.fixed_paid")}</span>
        <span class="tabular-nums text-ink2"
          >${fmtEuro(hl, m.fixedSpent)}
          <span class="text-muted">/ ${fmtEuro(hl, m.fixedBudget)}</span></span
        >
      </div>
      <div class="grid gap-1 rounded-[10px] border border-line px-3 py-2.5">
        ${line(t(hl, "finance.day_budget"), fmtEuro(hl, m.dayBudget))}
        ${line(t(hl, "finance.spent_today"), `− ${fmtEuro(hl, m.todaySpent)}`)}
        <div class="my-0.5 border-t border-line"></div>
        ${line(t(hl, "finance.today_possible"), fmtEuro(hl, m.todayPossible), true)}
      </div>
      ${this._week(m)}
    `;
  }
}
