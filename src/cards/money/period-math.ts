/* ================================================================== *
 * fibbers-period-math — "What does a normal pay period leave?" What comes
 * in, what the bills and savings take, and what is free to spend, for the
 * next full pay period: the day budget sensor's `next_period`. From a
 * bridge without it, every line says it is not known rather than being
 * added up here.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { readDayBudget } from "./finance/day-budget";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros, signedEuros } from "./finance/format";
import { cardTitle, sumRow } from "./finance/parts";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** A normal pay period, line by line. */
@customElement("fibbers-period-math")
export class FibbersPeriodMath extends FinanceCard {
  protected readonly grid = { rows: 4 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-period-math" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question, from when, and the sum. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const p = readDayBudget(st.attributes)?.nextPeriod;
      const unknown = t(hl, "money.state.unknown");
      return html`${cardTitle(
          t(hl, "money.period.title"),
          p
            ? html`<span class="text-[13px] text-ink2"
                >${t(hl, "money.period.from", { date: date(hl, p.start) })}</span
              >`
            : nothing,
        )}
        <div class="grid gap-2.5">
          ${sumRow(
            t(hl, "money.period.comes_in"),
            p ? euros(hl, p.income) : unknown,
          )}
          ${sumRow(
            t(hl, "money.period.bills"),
            p ? signedEuros(hl, -p.bills) : unknown,
            "reserved",
          )}
          ${sumRow(
            t(hl, "money.period.savings"),
            p ? signedEuros(hl, -p.toSavings) : unknown,
            "savings",
          )}
          ${sumRow(
            t(hl, "money.period.free"),
            p ? euros(hl, p.free) : unknown,
            p && p.free < 0 ? "over" : "good",
            true,
          )}
        </div>
        ${
          p
            ? nothing
            : html`<p class="m-0 mt-auto text-[13px] text-ink2">
                ${t(hl, "money.state.unknown_hint")}
              </p>`
        }`;
    });
  }
}
