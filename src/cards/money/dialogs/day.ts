/* ================================================================== *
 * fibbers-finance-day — one day of fibbers-today's strip: what can be
 * spent, and the income and bills expected that day.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import { billsOn, readDayBudget } from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import type { FinanceCardConfig } from "../finance/finance-card";
import { euros, signedEuros } from "../finance/format";
import { listRow, TONE } from "../finance/parts";

interface DayConfig extends FinanceCardConfig {
  /** The day, "YYYY-MM-DD". */
  date: string;
}

/** What one day of the coming week holds. */
@customElement("fibbers-finance-day")
export class FibbersFinanceDay extends DialogBody<DayConfig> {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** The day's budget, then its income and bills. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      const d = m?.days.find((x) => x.date === this.config.date);
      if (!m || !d) return this.empty(t(hl, "money.day.unknown"));
      const income = m.nextIncome?.date === d.date ? m.nextIncome : null;
      const bills = billsOn(m.bills, d.date);
      return html`<div>
          <div class="text-[13px] text-ink2">
            ${t(hl, "money.day.to_spend")}
          </div>
          <div class="${TONE.good.text} text-[36px] font-bold tabular-nums">
            ${euros(hl, d.budget)}
          </div>
        </div>
        ${
          income || bills.length
            ? html`<div>
                ${
                  income
                    ? listRow(
                        t(hl, "money.day.income", { person: income.person }),
                        signedEuros(hl, income.amount),
                        "good",
                      )
                    : ""
                }
                ${bills.map((b) =>
                  listRow(
                    b.name,
                    euros(hl, b.amount),
                    "reserved",
                    b.owner ?? "",
                  ),
                )}
              </div>`
            : html`<p class="m-0 text-[14px] text-ink2">
                ${t(hl, "money.day.quiet")}
              </p>`
        }`;
    });
  }
}
