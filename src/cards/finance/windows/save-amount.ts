/* Choose how much still goes to savings this pay period. The bridge says what an amount means: what is
 * saved then, what is left per day, what each later payday needs, and whether the fixed costs are
 * still covered. An amount that is too much can be saved too. */
import { html, nothing, type TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";

import type { PreviewRequest, PreviewResult } from "../bank-api";
import { AmountWindow } from "../lib/amount-window";
import { readDayBudget, type Saving } from "../lib/day-budget";
import { date, euros, exactEuros, fullDate } from "../lib/format";
import { notice, row, rowSection, TONE } from "../lib/parts";
import { invalidate } from "../lib/store";
import { DAY_BUDGET } from "../lib/period-names";

@registerElement("fibbers-finance-save-amount")
export class FibbersFinanceSaveAmount extends AmountWindow<PreviewResult> {
  protected readonly defaultEntity = DAY_BUDGET;

  private get _saving(): Saving | null {
    const attrs = this.hass?.states[this.entityId()]?.attributes;
    return (attrs && readDayBudget(attrs)?.saving) ?? null;
  }

  protected now(): number | undefined {
    return this._saving?.amount;
  }

  protected request(save: number): PreviewRequest {
    return { save };
  }

  protected field({ after, most }: PreviewResult): TemplateResult {
    return this.picker.field({
      calculated: this._saving?.calculated ?? 0,
      most,
      left: t(this.hass, "money.save.left", {
        amount: euros(this.hass, after.per_day),
      }),
      over: after.shortfall > 0,
    });
  }

  protected meaning({
    before,
    after,
    period,
    paydays_left: paydays,
    goal_date: goalDate,
  }: PreviewResult): TemplateResult {
    const hl = this.hass;
    const now = (amount: number): string =>
      t(hl, "money.save.total_sub", { amount: exactEuros(hl, amount) });
    // Otherwise some have an amount of their own, and it isn't for all of them.
    const even = after.share_per_payday === after.per_payday;
    const later =
      after.share_per_payday != null && paydays && goalDate
        ? row(
            t(hl, even ? "money.save.later" : "money.save.others"),
            exactEuros(hl, after.share_per_payday),
            {
              sub: even
                ? t(hl, "money.save.later_sub", {
                    count: paydays,
                    date: fullDate(hl, goalDate),
                  })
                : undefined,
            },
          )
        : nothing;
    const short = after.shortfall > 0;
    return html`${rowSection(
      t(hl, "money.save.means"),
      "",
      html`${row(
        t(hl, "money.save.total"),
        exactEuros(hl, after.saved + after.to_save),
        { sub: now(before.saved), tone: TONE.savings.text },
      )}
      ${row(t(hl, "money.save.per_day"), exactEuros(hl, after.per_day), {
        sub: now(before.per_day),
        tone: short ? TONE.over.text : TONE.plain.text,
      })}
      ${later}`,
    )}
    ${
      short
        ? notice(
            t(hl, "money.save.short", {
              amount: exactEuros(hl, after.shortfall),
              date: date(hl, period.payday),
            }),
            "over",
          )
        : notice(t(hl, "money.save.ok"), "good")
    }`;
  }

  // The calculated amount is no choice: the bridge keeps following the plan.
  protected async store(amount: number): Promise<void> {
    const saving = this._saving;
    if (!this.hass || !saving) return;
    if (amount === saving.calculated)
      await this.hass.callService("button", "press", {
        entity_id: saving.reset,
      });
    else
      await this.hass.callService("number", "set_value", {
        entity_id: saving.number,
        value: amount,
      });
    invalidate();
  }
}
