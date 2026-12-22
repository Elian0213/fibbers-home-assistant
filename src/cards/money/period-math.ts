/* ================================================================== *
 * fibbers-period-math — what a normal pay period leaves: what comes in,
 * minus the bills and the savings, for the next full pay period (the day
 * budget sensor's `next_period`). Then what that is per day, next to what a
 * day usually costs.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { readDayBudget, type NormalPeriod } from "./finance/day-budget";
import { bar } from "./finance/figures";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros, signedEuros } from "./finance/format";
import { cardTitle, TONE, type Tone } from "./finance/parts";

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

  /** The sum, then the bars. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      const p = m?.nextPeriod;
      if (!p) return this.empty(t(hl, "money.state.unknown_hint"));
      return html`${cardTitle(t(hl, "money.period.title"))} ${this._sum(p)}
      ${p.perDay == null ? nothing : this._perDay(p.perDay, m.usualPerDay)}`;
    });
  }

  private _sum(p: NormalPeriod): TemplateResult {
    const hl = this.hass;
    return html`<dl class="m-0 grid grid-cols-1 gap-2.5">
      ${this._line("comes_in", euros(hl, p.income), "plain")}
      ${this._line("bills", signedEuros(hl, -p.bills), "reserved")}
      ${this._line("savings", signedEuros(hl, -p.toSavings), "savings")}
      ${this._line("free", euros(hl, p.free), p.free < 0 ? "over" : "good", true)}
    </dl>`;
  }

  private _line(
    key: string,
    value: string,
    tone: Tone,
    result = false,
  ): TemplateResult {
    return html`<div
      class="${cx(
        "flex items-baseline justify-between gap-3",
        result ? "border-t border-line pt-3 text-[18px]" : "text-[15px]",
      )}"
    >
      <dt class="${cx("text-ink", result && "font-bold")}">
        ${t(this.hass, `money.period.${key}`)}
      </dt>
      <dd class="${cx("m-0 font-semibold tabular-nums", TONE[tone].text)}">
        ${value}
      </dd>
    </div>`;
  }

  private _perDay(plan: number, usual: number | null): TemplateResult {
    const top = Math.max(1, plan, usual ?? 0);
    return html`<div class="grid grid-cols-1 gap-2">
      ${this._bar("the_plan", plan, top, TONE.good.fill)}
      ${
        usual == null
          ? nothing
          : this._bar("your_usual", usual, top, TONE.plain.fill)
      }
    </div>`;
  }

  private _bar(
    key: string,
    perDay: number,
    top: number,
    fill: string,
  ): TemplateResult {
    const hl = this.hass;
    return html`<div
      class="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 text-[14px]"
    >
      <span class="text-ink2">${t(hl, `money.period.${key}`)}</span>
      ${bar(perDay / top, fill)}
      <span class="font-semibold tabular-nums text-ink"
        >${t(hl, "money.whatif.per_day", { amount: euros(hl, perDay) })}</span
      >
    </div>`;
  }
}
