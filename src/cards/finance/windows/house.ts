/* "How far are we with the house?" What is saved for the goal, whether we make it on the plan, on our
 * usual day and at our pace, and what to move next. From `sensor.household_savings`. With
 * `amounts: false` only the percentage and the dates are left. */
import { html, type TemplateResult } from "lit";

import { button } from "@/foundation/button";
import { closeWindow } from "@/foundation/window";
import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { navigate } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

import { bar, blocks } from "@/foundation/bars";
import { dayMark } from "@/foundation/mark";

import type { WhatIf } from "../bank-api";
import { numOr } from "../lib/attrs";
import { GOAL_BLOCKS, shareBlocks } from "../lib/blocks";
import type { DialogSpec } from "../lib/dialog";
import { DialogBody, type DialogBodyConfig } from "../lib/dialog-body";
import {
  euros,
  exactEuros,
  fullDate,
  longWeekday,
  monthShort,
} from "../lib/format";
import { midSentence } from "../lib/labels";
import { lead, rowSection } from "../lib/parts";
import {
  goalDifference,
  reachesGoal,
  readSavings,
  type Goal,
  type Outlook,
  type Savings,
} from "../lib/savings";
import { houseSays } from "../lib/sentences";

/** The options of the home tile of the goal; its window gets some of them. */
export interface HouseConfig {
  /** The savings sensor. */
  entity?: string;
  /** What the goal is called; "Savings goal" without it. */
  name?: string;
  /** The day budget sensor, for "Left today" on the tile. */
  budget?: string;
  /** False: only the percentage, for a screen that visitors see. */
  amounts?: boolean;
  /** Where "Open the plan" leads; no button without it. */
  plan_path?: string;
}

/** The window of the goal. */
export function houseWindow(
  hl: HomeAssistant | undefined,
  {
    entity = "sensor.household_savings",
    name,
    amounts = true,
    plan_path,
  }: HouseConfig,
): DialogSpec {
  const st = hl?.states[entity];
  const goal = st && readSavings(st.state, st.attributes)?.goal;
  const by = goal && fullDate(hl, goal.date);
  return {
    title: name || t(hl, "money.goal.title"),
    subtitle: by
      ? t(hl, amounts ? "money.goal.by" : "money.goal.on", {
          amount: euros(hl, goal.amount),
          date: by,
        })
      : undefined,
    params: { entity, amounts, plan_path },
  };
}

type HouseDialogConfig = DialogBodyConfig &
  Pick<HouseConfig, "amounts" | "plan_path">;

@registerElement("fibbers-finance-house")
export class FibbersFinanceHouse extends DialogBody<HouseDialogConfig> {
  protected readonly defaultEntity = "sensor.household_savings";

  private get _amounts(): boolean {
    return this.config.amounts !== false;
  }

  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const s = readSavings(st.state, st.attributes);
      if (!s?.goal) return this.empty(t(hl, "money.goal.no_goal"));
      const { goal, balance } = s;
      return html`<div class="grid grid-cols-1 gap-4">
          ${lead(houseSays(hl, balance, goal.amount, this._amounts))}
          ${blocks(shareBlocks(balance / goal.amount, GOAL_BLOCKS, "ink"))}
          ${this._amounts ? this._block(goal) : ""}
        </div>
        ${this._amounts && goal.outlook ? this._outlook(goal, goal.outlook) : ""}
        ${this._next(s)}`;
    });
  }

  private _block({ amount }: Goal): TemplateResult {
    const hl = this.hass;
    const block = amount / GOAL_BLOCKS;
    return html`<p class="m-0 text-small text-muted">
      ${t(hl, "money.circle.block", {
        amount: Number.isInteger(block)
          ? euros(hl, block)
          : exactEuros(hl, block),
      })}
    </p>`;
  }

  /** "Do we make it?" On the plan, as usual and at the pace so far. */
  private _outlook(
    goal: Goal,
    { plan, usual, pace }: Outlook,
  ): TemplateResult | "" {
    const hl = this.hass;
    if (!plan && !usual && !pace) return "";
    const line = (name: string, end: WhatIf | null): TemplateResult | "" => {
      if (!end) return "";
      const reaches = reachesGoal(end);
      return html`<li class="grid grid-cols-1 gap-1.5 pt-4">
        <p class="m-0 flex justify-between gap-3 text-body font-semibold">
          <span>${t(hl, name)}</span
          ><b class="tabular-nums ${reaches ? "text-mint" : "text-orange"}"
            >${euros(hl, end.projected)}</b
          >
        </p>
        ${bar(end.projected / goal.amount, reaches ? "mint" : "orange", { high: 12 })}
        <p class="m-0 text-small text-muted">
          ${t(hl, "money.whatif.per_day", { amount: euros(hl, end.per_day) })},
          ${midSentence(goalDifference(hl, end.difference))}
        </p>
      </li>`;
    };
    return html`<section>
      <h3 class="m-0 text-body font-bold text-ink">
        ${t(hl, "money.goal.makes")}
      </h3>
      <ul class="m-0 list-none p-0">
        ${line("money.goal.plan", plan)} ${line("money.goal.usual", usual)}
        ${pace ? line(`money.goal.pace.${pace.since}`, pace) : ""}
      </ul>
    </section>`;
  }

  /** The next two transfers of the plan. */
  private _next({ plan }: Savings): TemplateResult | "" {
    const hl = this.hass;
    const moves = plan.filter((m) => !m.done).slice(0, 2);
    if (!moves.length) return "";
    return rowSection(
      t(hl, "money.goal.next"),
      "",
      moves.map(({ date, amount }) => {
        const [, , dayOf] = date.split("-");
        return html`<div
          class="flex min-h-[65px] items-center gap-3 border-b border-line last:border-b-0"
        >
          ${dayMark(String(Number(dayOf)), monthShort(hl, date.slice(0, 7)))}
          <span class="min-w-0 flex-1 text-body font-semibold"
            >${t(hl, "money.flow.savings")}<span
              class="block text-small font-normal text-muted"
              >${longWeekday(hl, date)}</span
            ></span
          >
          ${
            this._amounts
              ? html`<b class="text-body font-semibold tabular-nums"
                  >${euros(hl, amount)}</b
                >`
              : ""
          }
        </div>`;
      }),
    );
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
