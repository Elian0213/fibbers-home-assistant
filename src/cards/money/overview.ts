/* ================================================================== *
 * fibbers-finance-overview — four KPI tiles (income, spent, left over with its
 * share of income, savings) and the plan switch. The switch sets
 * input_select.financieel_plan, which every other finance card reads, so one tap
 * re-budgets the whole page.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { budgetStatus } from "./period";
import {
  FINANCE_SCHEMA,
  fmtEuro,
  type FinanceConfig,
  type FinanceModel,
} from "./model";
import { MoneyCard, heading, statusChip } from "./money-card";

/** The status line under the plan: the state plus the next useful number. */
function statusLine(
  hl: Parameters<typeof fmtEuro>[0],
  m: FinanceModel,
): string {
  const status = budgetStatus(m.flexSpent, m.flexBudget, m.schedule);
  if (status === "over")
    return t(hl, "finance.line_over", {
      amount: fmtEuro(hl, m.flexSpent - m.flexBudget),
    });
  if (status === "tight")
    return t(hl, "finance.line_tight", {
      amount: fmtEuro(hl, m.flexSpent - m.schedule),
      day: fmtEuro(hl, m.dayBudget),
    });
  return t(hl, "finance.line_on_track", { day: fmtEuro(hl, m.dayBudget) });
}

/** Income, spent, left over and savings, with the plan switch. */
@customElement("fibbers-finance-overview")
export class FibbersFinanceOverview extends MoneyCard {
  static getStubConfig(): FinanceConfig {
    return { type: "custom:fibbers-finance-overview" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(FINANCE_SCHEMA);
  }

  private _select(plan: string): void {
    const id = this.config.plan_entity || "input_select.financieel_plan";
    Promise.resolve(
      this.hass?.callService("input_select", "select_option", {
        entity_id: id,
        option: plan,
      }),
    ).catch(() => {});
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const spent = m.flexSpent + m.fixedSpent;
    const share =
      m.income > 0 ? Math.round((m.planSaving / m.income) * 100) : 0;
    const tile = (label: string, value: string, sub = "", tone = "") =>
      html`<div class="min-w-0 rounded-[12px] bg-card2 px-3 py-2.5">
        <div class="truncate text-[11px] text-muted">${label}</div>
        <div
          class="${cx(
            "mt-0.5 truncate text-[18px] font-semibold tabular-nums",
            tone || "text-ink",
          )}"
        >
          ${value}
        </div>
        ${
          sub
            ? html`<div class="truncate text-[11px] text-ink2">${sub}</div>`
            : ""
        }
      </div>`;
    return html`
      ${heading(
        "solar:wallet-money-bold-duotone",
        t(hl, "finance.overview"),
        statusChip(hl, m.status),
      )}
      <div class="text-[12px] text-ink2">${statusLine(hl, m)}</div>
      <div class="grid grid-cols-2 gap-2 @[480px]:grid-cols-4">
        ${tile(t(hl, "finance.income"), fmtEuro(hl, m.income))}
        ${tile(
          t(hl, "finance.spent"),
          fmtEuro(hl, spent),
          t(hl, "finance.this_period"),
        )}
        ${tile(
          t(hl, "finance.left"),
          fmtEuro(hl, m.planSaving),
          t(hl, "finance.of_income", { pct: share }),
          m.planSaving < 0 ? "text-red" : "text-ink",
        )}
        ${tile(t(hl, "finance.savings"), fmtEuro(hl, m.savings))}
      </div>
      <div
        class="grid gap-1 rounded-[12px] bg-card2 p-1"
        style="grid-template-columns:repeat(${m.plans.length},minmax(0,1fr))"
        role="group"
        aria-label=${t(hl, "finance.plan")}
      >
        ${m.plans.map(
          (p) =>
            html`<button
              type="button"
              class="${cx(
                "h-11 min-w-0 truncate rounded-[9px] px-2 text-[13px] font-medium transition-colors",
                p === m.plan
                  ? "bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,.25)]"
                  : cx("text-ink2", pressable({ hover: "text" })),
              )}"
              aria-pressed=${p === m.plan ? "true" : "false"}
              @click=${() => this._select(p)}
            >
              ${p}
            </button>`,
        )}
      </div>
    `;
  }
}
