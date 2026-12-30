/* What to spend a day, and where the savings end on the goal date with that, as we spend
 * now and as usual: a ring each, full when it reaches the goal. Every number is the
 * bridge's. */
import { html, type TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { ringShape, type Fill } from "@/foundation/bars";
import { cx } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { WhatIf } from "./bank-api";
import { shareBlocks } from "./lib/blocks";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { euros } from "./lib/format";
import { icon } from "./lib/icons";
import { bigTitle, TONE } from "./lib/parts";
import { reachesGoal, readSavings } from "./lib/savings";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

const RING = { size: 92, thick: 11 };
const BLOCKS = 24;

/** White up to where it ends and orange for what is short, or all mint. */
const blocks = (end: WhatIf, goal: number): Fill[] =>
  reachesGoal(end)
    ? shareBlocks(1, BLOCKS, "mint")
    : shareBlocks(end.projected / goal, BLOCKS, "ink", "orange");

@registerCard(
  "fibbers-day-pace",
  "Fibbers Day Pace",
  "What to spend a day, and where the savings end with that, as now and as usual. Needs Fibbers Bridge 0.14.",
  { docs: "cards-finance-day-pace", preview: false },
)
export class FibbersDayPace extends FinanceCard {
  protected readonly grid = { rows: 4 };

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-day-pace" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const goal = readSavings(st.state, st.attributes)?.goal;
      if (!goal) return this.empty(t(hl, "money.goal.no_goal"));
      const { keepTo, pace, usual } = goal.outlook ?? {};
      if (!keepTo) return this.empty(t(hl, "money.state.unknown"));
      return html`${bigTitle(
          t(hl, "money.pace.title", { amount: euros(hl, keepTo.per_day) }),
        )}
        <ul class="m-0 flex list-none gap-2 p-0">
          ${this._item("plan", keepTo, goal.amount)}
          ${pace ? this._item("now", pace, goal.amount) : ""}
          ${usual ? this._item("usual", usual, goal.amount) : ""}
        </ul>`;
    });
  }

  private _item(name: string, end: WhatIf, goal: number): TemplateResult {
    const hl = this.hass;
    const reaches = reachesGoal(end);
    return html`<li class="min-w-0 flex-1 text-center">
      <span
        class="relative mx-auto mb-2 block size-[80px] @[358px]:size-[92px] @[560px]:size-[134px]"
      >
        ${ringShape(blocks(end, goal), RING, "block size-full")}
        <b
          class="absolute inset-0 flex items-center justify-center whitespace-nowrap text-[18px] tabular-nums text-ink @[358px]:text-[21px] @[560px]:font-number @[560px]:text-[34px] @[560px]:font-normal"
          >${euros(hl, end.per_day)}</b
        >
      </span>
      <span class="block text-[15px] text-muted"
        >${t(hl, `money.pace.${name}`)}</span
      >
      <b
        class="${cx(
          "block text-small leading-normal tabular-nums @[358px]:text-[15px] @[560px]:text-[18px]",
          TONE[reaches ? "good" : "over"].text,
        )}"
        >${
          reaches
            ? html`<span
                class="inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >${euros(hl, end.projected)}${icon("check", {
                  size: 16,
                  stroke: 3,
                })}<span class="sr-only"
                  >${t(hl, "money.pace.reached")}</span
                ></span
              >`
            : t(hl, "money.pace.short", {
                amount: euros(hl, Math.abs(end.difference)),
              })
        }</b
      >
    </li>`;
  }
}
