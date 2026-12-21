/* ================================================================== *
 * fibbers-income — "What still comes in?" Every salary and allowance with
 * the date it is expected next, from `sensor.household_day_budget`. One
 * that is overdue is marked late.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { readDayBudget, type Income } from "./finance/day-budget";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, signedEuros } from "./finance/format";
import { messageText } from "./finance/labels";
import { cardTitle, datedRow } from "./finance/parts";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** The incomes still expected. */
@customElement("fibbers-income")
export class FibbersIncome extends FinanceCard {
  protected readonly grid = { columns: 6, rows: 5 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-income" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question and every income, the next one first. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const incomes = readDayBudget(st.attributes)?.incomes ?? [];
      if (!incomes.length) return this.empty(t(this.hass, "money.income.none"));
      return html`${cardTitle(t(this.hass, "money.income.title"))}
        <div>${incomes.map((i) => this._row(i))}</div>`;
    });
  }

  private _row(i: Income): TemplateResult {
    const hl = this.hass;
    const what =
      i.kind === "salary"
        ? t(hl, "money.income.salary", { person: i.person })
        : t(hl, "money.income.allowance", {
            name: messageText(hl, "allowance", { key: i.name ?? "toeslag" }),
            person: i.person,
          });
    return datedRow(
      date(hl, i.date),
      what,
      signedEuros(hl, i.amount),
      i.late ? "reserved" : "good",
      i.late ? t(hl, "money.income.late") : "",
    );
  }
}
