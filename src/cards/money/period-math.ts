/* ================================================================== *
 * fibbers-period-math — "What does a normal pay period leave?" What comes
 * in, what the bills and savings take, and what is free to spend, for the
 * next full pay period. Fibbers Bridge 0.10 reports only the savings part
 * (`sensor.household_savings`); the other lines say they are not known
 * rather than being added up here.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, signedEuros } from "./finance/format";
import { cardTitle, sumRow } from "./finance/parts";
import { readSavings } from "./finance/savings";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** A normal pay period, line by line. */
@customElement("fibbers-period-math")
export class FibbersPeriodMath extends FinanceCard {
  protected readonly grid = { columns: 4, rows: 4, min_columns: 4 };

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-period-math" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question, the sum, and a line on what is still missing. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const goal = readSavings(st.state, st.attributes)?.goal;
      const from = goal?.paydays[0]?.date;
      const unknown = t(hl, "money.state.unknown");
      return html`${cardTitle(
          t(hl, "money.period.title"),
          from
            ? html`<span class="text-[13px] text-ink2"
                >${t(hl, "money.period.from", { date: date(hl, from) })}</span
              >`
            : nothing,
        )}
        <div class="grid gap-2.5">
          ${sumRow(t(hl, "money.period.comes_in"), unknown)}
          ${sumRow(t(hl, "money.period.bills"), unknown, "reserved")}
          ${
            goal
              ? sumRow(
                  t(hl, "money.period.savings"),
                  signedEuros(hl, -goal.neededPerPayday),
                  "savings",
                )
              : sumRow(t(hl, "money.period.savings"), unknown, "savings")
          }
          ${sumRow(t(hl, "money.period.free"), unknown, "plain", true)}
        </div>
        <p class="m-0 mt-auto text-[13px] text-ink2">
          ${t(hl, "money.state.unknown_hint")}
        </p>`;
    });
  }
}
