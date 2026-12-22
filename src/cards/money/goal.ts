/* ================================================================== *
 * fibbers-goal — "Are we on track for the goal?" From
 * `sensor.household_savings`: what is saved towards the goal, by when,
 * and whether the current pace gets there. The full variant heads the
 * Plan page with what each payday must add; the compact one sits on the
 * Today page and can lead to the Plan page through `tap_action`. Takes
 * over fibbers-savings-target.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros, fullDate } from "./finance/format";
import { choiceProblem, type GridSize } from "./finance/grid";
import { actionButton, cardTitle, pill, TONE } from "./finance/parts";
import { readSavings, type Goal } from "./finance/savings";

const VARIANTS = ["compact", "full"] as const;

export interface GoalConfig extends FinanceCardConfig {
  /** `full` (default) for the Plan page, `compact` for Today. */
  variant?: (typeof VARIANTS)[number];
  /** Where "See the plan" leads, usually the Plan page. */
  tap_action?: ActionConfig;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  {
    name: "variant",
    selector: { select: { options: [...VARIANTS], mode: "dropdown" } },
  },
  { name: "tap_action", selector: { ui_action: {} } },
];

/** The savings goal and whether the current pace reaches it. */
@customElement("fibbers-goal")
export class FibbersGoal extends FinanceCard<GoalConfig> {
  /** Taller when compact: it sits in a narrow section. */
  protected get grid(): GridSize {
    return { rows: this._compact() ? 4 : 3 };
  }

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
      return this._compact()
        ? this._compactView(s.balance, s.goal)
        : this._fullView(s.balance, s.goal);
    });
  }

  private _compact(): boolean {
    return this.config?.variant === "compact";
  }

  private _title(goal: Goal): TemplateResult {
    const behind = goal.shortfall > 0;
    return cardTitle(
      t(this.hass, "money.goal.title"),
      pill(
        t(this.hass, behind ? "money.goal.behind" : "money.goal.on_track"),
        behind ? "reserved" : "good",
      ),
    );
  }

  private _meter(goal: Goal, thick: boolean): TemplateResult {
    return html`<div
      class="${cx(
        "overflow-hidden rounded-full bg-track",
        thick ? "h-3.5" : "h-2",
      )}"
      role="meter"
      aria-label=${t(this.hass, "money.goal.meter")}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow=${Math.round(goal.progressPct)}
    >
      <div
        class="${TONE.savings.fill} h-full rounded-full"
        style="width:${goal.progressPct}%"
      ></div>
    </div>`;
  }

  private _of(goal: Goal): string {
    return t(this.hass, "money.goal.of", {
      goal: euros(this.hass, goal.amount),
      date: fullDate(this.hass, goal.date),
    });
  }

  private _compactView(balance: number, goal: Goal): TemplateResult {
    const hl = this.hass;
    const action = this.config.tap_action;
    return html`${this._title(goal)}
      <div>
        <div
          class="${
            TONE.savings.text
          } text-[34px] font-bold leading-none tabular-nums"
        >
          ${euros(hl, balance)}
        </div>
        <div class="mt-1.5 text-[13px] text-ink2">${this._of(goal)}</div>
      </div>
      ${this._meter(goal, false)}
      <p class="m-0 text-[14px] leading-normal text-ink2">
        ${
          goal.shortfall > 0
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

  // Three numbers: the balance, the goal and what each payday must add.
  // How far the pace falls short is said in words; the pill carries it.
  private _fullView(balance: number, goal: Goal): TemplateResult {
    const hl = this.hass;
    const now = goal.neededThisPeriod;
    const plan = t(hl, now > 0 ? "money.goal.plan_now" : "money.goal.plan", {
      now: euros(hl, now),
      amount: euros(hl, goal.neededPerPayday),
      count: goal.paydaysLeft,
      date: fullDate(hl, goal.date),
    });
    const pace = t(
      hl,
      goal.shortfall > 0 ? "money.goal.pace_short" : "money.goal.pace_ok",
    );
    return html`${this._title(goal)}
      <div class="grid items-center gap-7 @[720px]:grid-cols-2">
        <div class="flex min-w-0 flex-col gap-2.5">
          <span class="text-[14px] text-ink2"
            >${t(hl, "money.goal.saved")}</span
          >
          <div class="flex flex-wrap items-baseline gap-2.5">
            <span
              class="${
                TONE.savings.text
              } text-[52px] font-bold leading-none tracking-[-0.03em] tabular-nums"
              >${euros(hl, balance)}</span
            >
            <span class="text-[16px] text-ink2">${this._of(goal)}</span>
          </div>
          ${this._meter(goal, true)}
        </div>
        <p class="m-0 text-[16px] leading-normal text-ink2">
          ${goal.paydaysLeft > 0 ? `${plan} ` : ""}${pace}
        </p>
      </div>`;
  }
}
