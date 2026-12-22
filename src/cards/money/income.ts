/* ================================================================== *
 * fibbers-income — every salary and allowance with the day it is expected
 * next, from `sensor.household_day_budget`. One that is overdue is marked
 * late. A row opens what came in this pay period.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  readDayBudget,
  type DayBudget,
  type Income,
} from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, signedEuros } from "./finance/format";
import { incomeName } from "./finance/labels";
import { cardTitle, lineRow, pill, TONE } from "./finance/parts";
import { incomeWindow } from "./finance/windows";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** The incomes still expected. */
@customElement("fibbers-income")
export class FibbersIncome extends FinanceCard {
  protected readonly grid = { rows: 5 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-income" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** Every income, the next one first. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      if (!m?.incomes.length)
        return this.empty(t(this.hass, "money.income.none"));
      return html`${cardTitle(t(this.hass, "money.income.title"))}
        <ul class="m-0 list-none p-0">
          ${m.incomes.map((i) => this._row(i, () => this._open(m)))}
        </ul>`;
    });
  }

  private _row(i: Income, open: () => void): TemplateResult {
    const hl = this.hass;
    return lineRow(
      date(hl, i.date),
      incomeName(hl, i),
      signedEuros(hl, i.amount),
      open,
      {
        tone: TONE.good.text,
        mark: i.late
          ? pill(t(hl, "money.bills.group.late"), "reserved")
          : nothing,
      },
    );
  }

  private _open({ period, today }: DayBudget): void {
    openFinanceDialog(
      this,
      "income",
      incomeWindow(this.hass, {
        start: period?.start ?? today.date,
        end: period?.end ?? today.date,
      }),
    );
  }
}
