/* ================================================================== *
 * fibbers-money-flow — "Where does the money go until payday?" What the
 * bills still need, what the goal asks to move to savings, and what is
 * free to spend, until the period ends: the day budget sensor's
 * `period_flow`. From a bridge without it, the bills come from the same
 * sensor, the savings from `sensor.household_savings`, and free to spend
 * says it is not known. Tapping the bills opens the bills dialog.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  readDayBudget,
  type DayBudget,
  type PeriodFlow,
} from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { day, euros } from "./finance/format";
import { sensorProblem } from "./finance/grid";
import { cardTitle, TONE, type Tone } from "./finance/parts";
import { readSavings } from "./finance/savings";

export interface MoneyFlowConfig extends FinanceCardConfig {
  /** The savings sensor (default sensor.household_savings). */
  savings_entity?: string;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "savings_entity", selector: { entity: { domain: "sensor" } } },
];

const TILE = "flex min-w-0 flex-col gap-1 rounded-[14px] p-3.5 text-left";

/** Bills, savings and free money until the next income. */
@customElement("fibbers-money-flow")
export class FibbersMoneyFlow extends FinanceCard<MoneyFlowConfig> {
  protected readonly grid = { rows: 3 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  static getStubConfig(): MoneyFlowConfig {
    return { type: "custom:fibbers-money-flow" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** Both sensors, when set, must be sensors. */
  protected configProblem(config: MoneyFlowConfig): string | null {
    return (
      super.configProblem(config) ??
      (config.savings_entity == null
        ? null
        : sensorProblem(config.savings_entity))
    );
  }

  private _savingsId(): string {
    return this.config.savings_entity || "sensor.household_savings";
  }

  /** The day budget and the savings sensor. */
  protected watched(): string[] {
    return [...super.watched(), this._savingsId()];
  }

  /** The question, until when, and the three parts. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      if (!m?.billTotals) return this.empty(t(this.hass, "money.flow.empty"));
      return this._flow(m);
    });
  }

  private _flow(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const f = m.flow;
    const until = f?.until ?? m.nextIncome?.date;
    const bills = f?.bills ?? m.billTotals?.toKeep ?? 0;
    return html`${cardTitle(
        t(hl, "money.flow.title"),
        until
          ? html`<span class="text-[13px] text-ink2"
              >${t(hl, "money.flow.until", { date: day(hl, until) })}</span
            >`
          : nothing,
      )}
      <div class="grid grid-cols-1 gap-2.5 @[480px]:grid-cols-3">
        <button
          type="button"
          class="${cx(TILE, TONE.reserved.soft, pressable({ hover: "bright" }))}"
          @click=${() =>
            openFinanceDialog(this, "bills", {
              title: t(hl, "money.bills.dialog_title", {
                amount: euros(hl, bills),
              }),
              params: { entity: this.entityId() },
            })}
        >
          ${this._tile(
            "reserved",
            "money.flow.bills",
            euros(hl, bills),
            t(hl, "money.flow.bills_hint"),
          )}
        </button>
        <div class="${cx(TILE, TONE.savings.soft)}">${this._savings(f)}</div>
        <div class="${cx(TILE, f ? TONE.good.soft : "bg-card2")}">
          ${
            f
              ? this._tile(
                  "good",
                  "money.flow.free",
                  euros(hl, f.free),
                  t(hl, "money.flow.free_hint"),
                )
              : this._missing("money.flow.free")
          }
        </div>
      </div>`;
  }

  // What is still to save this period; from a bridge that doesn't report
  // it, what the goal needs per payday, as one payday comes before the next.
  private _savings(f: PeriodFlow | null): TemplateResult {
    const hl = this.hass;
    if (f)
      return this._tile(
        "savings",
        "money.flow.savings",
        euros(hl, f.toSavings),
        t(hl, "money.flow.savings_left"),
      );
    const sav = hl?.states[this._savingsId()];
    const goal = sav ? readSavings(sav.state, sav.attributes)?.goal : null;
    if (!goal) return this._missing("money.flow.savings");
    return this._tile(
      "savings",
      "money.flow.savings",
      euros(hl, goal.neededPerPayday),
      t(hl, "money.flow.savings_hint"),
    );
  }

  private _tile(
    tone: Tone,
    label: string,
    amount: string,
    hint: string,
  ): TemplateResult {
    return html`<span class="text-[13px] font-semibold"
        >${t(this.hass, label)}</span
      >
      <span class="${cx("text-[24px] font-bold tabular-nums", TONE[tone].text)}"
        >${amount}</span
      >
      <span class="text-[12.5px] text-ink2">${hint}</span>`;
  }

  // The bridge does not report this part yet; say so instead of guessing.
  private _missing(label: string): TemplateResult {
    return html`<span class="text-[13px] font-semibold text-ink"
        >${t(this.hass, label)}</span
      >
      <span class="text-[15px] text-ink2"
        >${t(this.hass, "money.state.unknown")}</span
      >
      <span class="text-[12.5px] text-muted"
        >${t(this.hass, "money.state.unknown_hint")}</span
      >`;
  }
}
