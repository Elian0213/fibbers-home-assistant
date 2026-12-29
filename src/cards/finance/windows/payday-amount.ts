/* What one of the later paydays puts in savings. Without an amount of its own a payday takes an even
 * share of what is still needed, so another amount here changes the others. */
import type { TemplateResult } from "lit";
import { html, nothing } from "lit";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";

import type { PaydayPreview, PreviewRequest } from "../bank-api";
import { AmountWindow } from "../lib/amount-window";
import type { DialogBodyConfig } from "../lib/dialog-body";
import { date, euros, exactEuros, fullDate } from "../lib/format";
import { notice, row, rowSection } from "../lib/parts";
import { readSavings } from "../lib/savings";
import { bridgeWrite } from "../lib/store";

interface PaydayConfig extends DialogBodyConfig {
  /** The payday, "YYYY-MM-DD". */
  date: string;
}

@registerElement("fibbers-finance-payday-amount")
export class FibbersFinancePaydayAmount extends AmountWindow<
  PaydayPreview,
  PaydayConfig
> {
  protected readonly defaultEntity = "sensor.household_savings";

  protected now(): number | undefined {
    const st = this.hass?.states[this.entityId()];
    const plan = st && readSavings(st.state, st.attributes)?.plan;
    return plan?.find((m) => !m.done && m.date === this.config?.date)?.amount;
  }

  protected request(save: number): PreviewRequest {
    return { save, payday: this.config.date };
  }

  protected field({ calculated, most, after }: PaydayPreview): TemplateResult {
    return this.picker.field({
      calculated,
      // Without a known income there is no most.
      most: most ?? Math.max(calculated, this.picker.amount ?? 0) * 2,
      left: t(this.hass, "money.save.left", {
        amount: euros(this.hass, after.per_day),
      }),
      over: !!after.short,
    });
  }

  protected meaning({
    before,
    after,
    period,
    goal_date: goalDate,
  }: PaydayPreview): TemplateResult {
    const hl = this.hass;
    const now = (amount: number): string =>
      t(hl, "money.save.total_sub", { amount: exactEuros(hl, amount) });
    const { short, share_per_payday: share, plan_short: missing } = after;
    return html`${rowSection(
      t(hl, "money.save.means"),
      "",
      html`${row(
        t(hl, "money.save.per_day_from", { date: date(hl, period.start) }),
        exactEuros(hl, after.per_day),
        { sub: now(before.per_day), tone: short ? "text-orange" : undefined },
      )}
      ${
        share == null
          ? nothing
          : row(t(hl, "money.save.others"), exactEuros(hl, share), {
              sub: now(before.share_per_payday ?? 0),
            })
      }
      ${row(t(hl, "money.save.plan_end"), exactEuros(hl, after.plan_end), {
        sub: fullDate(hl, goalDate),
        tone: missing > 0 ? "text-orange" : "text-mint",
      })}`,
    )}
    ${
      short
        ? notice(
            t(hl, "money.save.payday_short", { amount: exactEuros(hl, short) }),
            "over",
          )
        : nothing
    }
    ${
      missing > 0
        ? notice(
            t(hl, "money.save.plan_short", { amount: exactEuros(hl, missing) }),
            "over",
          )
        : nothing
    }
    ${!short && !(missing > 0) ? notice(t(hl, "money.save.plan_ok"), "good") : nothing}`;
  }

  // Without an amount the payday takes its share again.
  protected async store(amount: number): Promise<void> {
    const { hass } = this;
    const { date: payday } = this.config;
    if (!hass) return;
    const share = this.bridge.value?.calculated;
    await bridgeWrite(
      hass,
      "set_payday_amount",
      amount === share ? { date: payday } : { date: payday, amount },
    );
  }
}
