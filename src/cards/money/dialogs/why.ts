/* ================================================================== *
 * fibbers-finance-why — the "Why this amount?" dialog of fibbers-today:
 * today's budget, what was spent and what is left, and the bridge's
 * explanation in words. Opens with the number the reader tapped.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import { readDayBudget } from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import { euros, signedEuros } from "../finance/format";
import { messageText } from "../finance/labels";
import { sumRow } from "../finance/parts";

/** Why today's amount is what it is. */
@customElement("fibbers-finance-why")
export class FibbersFinanceWhy extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** Budget, spent and left, then the explanation. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(hl, "money.today.empty"));
      const { today } = m;
      return html`${sumRow(t(hl, "money.why.budget"), euros(hl, today.budget))}
      ${sumRow(t(hl, "money.why.spent"), signedEuros(hl, -today.spent), "over")}
      ${sumRow(t(hl, "money.why.left"), euros(hl, today.left), today.left < 0 ? "over" : "good", true)}
      ${
        m.explanation
          ? html`<p class="m-0 text-[14px] leading-normal text-ink2">
              ${messageText(hl, "explanation", m.explanation)}
            </p>`
          : ""
      }`;
    });
  }
}
