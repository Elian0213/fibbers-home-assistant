/* ================================================================== *
 * fibbers-goal — "Are we on track for the goal?" From
 * `sensor.household_savings`: what is saved towards the goal, by when,
 * and whether the current pace gets there. The compact variant sits on
 * the Today page and can lead to the Plan page through `tap_action`.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros, fullDate } from "./finance/format";
import { choiceProblem } from "./finance/grid";
import { actionButton, cardTitle, pill, TONE } from "./finance/parts";
import { readSavings, type Goal } from "./finance/savings";

const VARIANTS = ["compact"] as const;

export interface GoalConfig extends FinanceCardConfig {
  variant?: (typeof VARIANTS)[number];
  /** Where "See the plan" leads, usually the Plan page. */
  tap_action?: ActionConfig;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "tap_action", selector: { ui_action: {} } },
];

/** The savings goal and whether the current pace reaches it. */
@customElement("fibbers-goal")
export class FibbersGoal extends FinanceCard<GoalConfig> {
  protected readonly grid = { columns: 4, rows: 4, min_columns: 4 };

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): GoalConfig {
    return { type: "custom:fibbers-goal", variant: "compact" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** A sensor, and a variant this card knows. */
  protected configProblem(config: GoalConfig): string | null {
    return (
      super.configProblem(config) ??
      choiceProblem("variant", config.variant, VARIANTS)
    );
  }

  /** The question, the verdict, what is saved and how it is going. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const s = readSavings(st.state, st.attributes);
      if (!s?.goal) return this.empty(t(this.hass, "money.goal.no_goal"));
      return this._compact(s.balance, s.goal);
    });
  }

  private _compact(balance: number, goal: Goal): TemplateResult {
    const hl = this.hass;
    const behind = goal.shortfall > 0;
    const action = this.config.tap_action;
    return html`${cardTitle(
        t(hl, "money.goal.title"),
        pill(
          t(hl, behind ? "money.goal.behind" : "money.goal.on_track"),
          behind ? "reserved" : "good",
        ),
      )}
      <div>
        <div
          class="${
            TONE.savings.text
          } text-[34px] font-bold leading-none tabular-nums"
        >
          ${euros(hl, balance)}
        </div>
        <div class="mt-1.5 text-[13px] text-ink2">
          ${t(hl, "money.goal.of", {
            goal: euros(hl, goal.amount),
            date: fullDate(hl, goal.date),
          })}
        </div>
      </div>
      <div
        class="h-2 overflow-hidden rounded-full bg-track"
        role="meter"
        aria-label=${t(hl, "money.goal.meter")}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow=${Math.round(goal.progressPct)}
      >
        <div
          class="${TONE.savings.fill} h-full rounded-full"
          style="width:${goal.progressPct}%"
        ></div>
      </div>
      <p class="m-0 text-[14px] leading-normal text-ink2">
        ${
          behind
            ? t(hl, "money.goal.short", { amount: euros(hl, goal.shortfall) })
            : t(hl, "money.goal.reached")
        }
      </p>
      ${
        action
          ? html`<div class="self-end">
              ${actionButton(t(hl, "money.goal.see_plan"), () =>
                runAction(action, hl, this),
              )}
            </div>`
          : ""
      }`;
  }
}
