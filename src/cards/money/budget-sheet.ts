/* ================================================================== *
 * fibbers-budget-sheet — opened from a fibbers-budget row: the category this
 * period against its budget, the agreement for it, and the shops it went to.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import { fmtEuro, type FinanceConfig, type FinanceModel } from "./model";
import { MoneyCard, budgetBar, catName } from "./money-card";
import { budgetStatus, schedule } from "./period";

interface BudgetSheetConfig extends FinanceConfig {
  category: string;
  agreements?: Record<string, string>;
}

/** The sheet behind a budget row: the shops booked this period and the agreement. */
@customElement("fibbers-budget-sheet")
export class FibbersBudgetSheet extends MoneyCard<BudgetSheetConfig> {
  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const c = [...m.flex, ...m.fixed].find(
      (x) => x.key === this.config.category,
    );
    if (!c) return html`<div class="text-[13px] text-muted">—</div>`;
    const pace = schedule(c.budget, m.period.day, m.period.days);
    const shops = new Map<string, { total: number; visits: number }>();
    c.transactions.forEach((tx) => {
      const k = tx.shop || t(hl, "finance.unknown_shop");
      const s = shops.get(k) || { total: 0, visits: 0 };
      shops.set(k, {
        total: s.total + Number(tx.amount),
        visits: s.visits + 1,
      });
    });
    const agreement = this.config.agreements?.[c.key];
    return html`
      <div class="flex items-baseline justify-between text-[13px]">
        <span class="text-ink2">${t(hl, "finance.this_period")}</span>
        <span class="tabular-nums text-ink"
          >${fmtEuro(hl, c.spent)} / ${fmtEuro(hl, c.budget)}</span
        >
      </div>
      ${budgetBar(c.spent, c.budget, catName(hl, c.key), {
        pace,
        status: budgetStatus(c.spent, c.budget, pace),
      })}
      ${
        agreement
          ? html`<div
              class="flex gap-2 rounded-[10px] bg-card2 px-3 py-2 text-[13px] text-ink"
            >
              <fib-icon
                class="h-4 w-4 flex-none text-ink2 [--mdc-icon-size:16px]"
                icon="solar:document-text-bold-duotone"
              ></fib-icon>
              <span>${agreement}</span>
            </div>`
          : nothing
      }
      <div class="text-[11px] font-medium text-muted">
        ${t(hl, "finance.shops")}
      </div>
      ${
        shops.size
          ? html`<div class="grid gap-1">
              ${[...shops.entries()]
                .sort((a, b) => b[1].total - a[1].total)
                .map(
                  ([shop, s]) =>
                    html`<div
                      class="flex items-baseline gap-2 py-1 text-[13px]"
                    >
                      <span class="min-w-0 flex-1 truncate text-ink"
                        >${shop}</span
                      >
                      <span class="text-[11px] text-muted"
                        >${t(hl, "finance.visits", { count: s.visits })}</span
                      >
                      <span class="tabular-nums text-ink2"
                        >${fmtEuro(hl, s.total)}</span
                      >
                    </div>`,
                )}
            </div>`
          : html`<div class="text-[13px] text-muted">
              ${t(hl, "finance.no_shops")}
            </div>`
      }
    `;
  }
}
