/* The window of the goal on the home page: the bar, what is still to go, what this pay
 * period put in, and what comes next: the next payday, what goes to savings then and
 * what is left today. From `sensor.household_savings` and, for today, the day budget.
 * With `amounts: false` only the percentage and the dates are left. */
import { html, type TemplateResult } from "lit";

import { button } from "@/foundation/button";
import { closeWindow } from "@/foundation/window";
import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { navigate } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

import { numOr } from "../finance/attrs";
import { readDayBudget } from "../finance/day-budget";
import type { DialogSpec } from "../finance/dialog";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { bar } from "../finance/figures";
import { date, day, euros, signedEuros } from "../finance/format";
import { midSentence } from "../finance/labels";
import { row, rowSection, TONE } from "../finance/parts";
import { readSavings, type Goal, type Savings } from "../finance/savings";

/** What the home tile of the goal and its window share. */
export interface HouseConfig {
  /** The savings sensor. */
  entity?: string;
  /** What the goal is called; "Savings goal" without it. */
  name?: string;
  /** The day budget sensor, for what is left today. */
  budget?: string;
  /** False: only the percentage, for a screen that visitors see. */
  amounts?: boolean;
  /** Where "Open the plan" leads; no button without it. */
  plan_path?: string;
}

const percent = (goal: Goal): string => `${Math.round(goal.progressPct)}%`;

/** The window of the goal; its title has what is saved once that is known. */
export function houseWindow(
  hl: HomeAssistant | undefined,
  {
    entity = "sensor.household_savings",
    name,
    budget,
    amounts = true,
    plan_path,
  }: HouseConfig,
): DialogSpec {
  const st = hl?.states[entity];
  const s = st && readSavings(st.state, st.attributes);
  const called = name || t(hl, "money.goal.title");
  return {
    title: s?.goal
      ? t(hl, "money.goal.for", {
          amount: amounts ? euros(hl, s.balance) : percent(s.goal),
          name: midSentence(called),
        })
      : called,
    subtitle:
      s?.goal && amounts
        ? t(hl, "money.goal.of", { goal: euros(hl, s.goal.amount) })
        : undefined,
    params: { entity, budget, amounts, plan_path },
  };
}

type HouseDialogConfig = DialogBodyConfig &
  Pick<HouseConfig, "budget" | "amounts" | "plan_path">;

@registerElement("fibbers-finance-house")
export class FibbersFinanceHouse extends DialogBody<HouseDialogConfig> {
  protected readonly defaultEntity = "sensor.household_savings";

  protected watched(): string[] {
    const { budget } = this.config ?? {};
    return [...super.watched(), ...(budget ? [budget] : [])];
  }

  private get _amounts(): boolean {
    return this.config.amounts !== false;
  }

  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const s = readSavings(st.state, st.attributes);
      if (!s?.goal) return this.empty(t(hl, "money.goal.no_goal"));
      const { goal } = s;
      const amount = euros(hl, goal.amount);
      const by = date(hl, goal.date);
      const next = this._next(goal);
      return html`<div>
        ${bar(goal.progressPct / 100, TONE.savings.fill, "h-3.5")}
        <p
          class="m-0 mt-2 flex flex-wrap justify-between gap-x-4 text-small tabular-nums text-ink2"
        >
          <span>${percent(goal)}</span>
          <span
            >${
              this._amounts
                ? t(hl, "money.goal.by", { amount, date: by })
                : t(hl, "money.goal.on", { date: by })
            }</span
          >
        </p>
        ${this._amounts ? this._boxes(s, goal) : ""}
        ${
          next.length
            ? html`<div class="mt-[22px]">
                ${rowSection(t(hl, "money.goal.next"), "", next)}
              </div>`
            : ""
        }
      </div>`;
    });
  }

  /** What is still to go, and what this pay period put in. */
  private _boxes({ balance, plan }: Savings, goal: Goal): TemplateResult {
    const hl = this.hass;
    const moved = plan.find((m) => m.done);
    const box = (label: string, value: string): TemplateResult =>
      html`<div class="min-w-0 rounded-[14px] bg-card2 p-3">
        <dt class="text-small text-ink2">${label}</dt>
        <dd class="m-0 text-[20px] font-bold leading-[1.3] tabular-nums">
          ${value}
        </dd>
      </div>`;
    return html`<dl class="m-0 mt-[18px] grid grid-cols-2 gap-2">
      ${box(
        t(hl, "money.goal.to_go"),
        euros(hl, Math.max(0, goal.amount - balance)),
      )}
      ${
        moved
          ? box(
              t(hl, "money.goal.this_period"),
              signedEuros(hl, moved.amount - moved.takenOut),
            )
          : ""
      }
    </dl>`;
  }

  private _next(goal: Goal): TemplateResult[] {
    const hl = this.hass;
    const payday = goal.paydays[0]?.date;
    const st = this.config.budget ? hl?.states[this.config.budget] : undefined;
    const m = st && this._amounts ? readDayBudget(st.attributes) : null;
    return [
      payday
        ? row(t(hl, "money.goal.next_payday"), "", { sub: day(hl, payday) })
        : null,
      payday && this._amounts && goal.neededPerPayday > 0
        ? row(
            t(hl, "money.goal.then_savings"),
            euros(hl, goal.neededPerPayday),
            {
              sub: t(hl, "money.goal.then_savings_sub"),
              tone: TONE.savings.text,
            },
          )
        : null,
      m
        ? row(t(hl, "money.why.left"), euros(hl, m.today.left), {
            sub: m.flow
              ? t(hl, "money.today.payday", { count: m.flow.days })
              : "",
          })
        : null,
    ].filter((r): r is TemplateResult => !!r);
  }

  protected footer(): TemplateResult | null {
    const path = this.config.plan_path;
    const st = this.hass?.states[this.entityId()];
    if (!path || numOr(st?.state, null) == null) return null;
    return button(t(this.hass, "money.goal.open_plan"), () => {
      closeWindow();
      navigate(path);
    });
  }
}
