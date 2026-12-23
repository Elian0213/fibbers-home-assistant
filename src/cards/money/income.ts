/* ================================================================== *
 * fibbers-income — every salary and allowance with the day it is expected
 * next, from `sensor.household_day_budget`. One that is overdue is marked
 * late. A row opens what came in this pay period.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { readDayBudget } from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { incomeRows } from "./finance/income-rows";
import { cardTitle } from "./finance/parts";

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
      ${incomeRows(this.hass, m, (window) =>
        openFinanceDialog(this, "income", window),
      )}`;
    });
  }
}
