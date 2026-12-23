/* ================================================================== *
 * fibbers-day-pace — what to spend a day, and where the savings end on the
 * goal date with that, as we spend now and as usual: a circle each, full
 * when it reaches the goal. Every number is the bridge's.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import type { WhatIf } from "./bank-api";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros } from "./finance/format";
import { icon } from "./finance/icons";
import { bigTitle, TONE } from "./finance/parts";
import { ring, type Arc } from "./finance/ring";
import { reachesGoal, readSavings } from "./finance/savings";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

const RING = { size: 92, stroke: 14 };

/** Blue up to where it ends and amber for what is short, or all green. */
function arcs(end: WhatIf, goal: number): Arc[] {
  if (reachesGoal(end))
    return [{ from: 0, to: 1, color: "var(--color-accent)" }];
  const share = Math.min(1, Math.max(0, end.projected / goal));
  return [
    { from: 0, to: share, color: "var(--color-blue)" },
    { from: share, to: 1, color: "var(--color-amber)" },
  ];
}

/** Three amounts a day and where each ends. */
@customElement("fibbers-day-pace")
export class FibbersDayPace extends FinanceCard {
  protected readonly grid = { rows: 4 };

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-day-pace" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The amount to keep to, and the circles. */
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
        ${ring(arcs(end, goal), RING, "block size-full")}
        <b
          class="absolute inset-0 flex items-center justify-center whitespace-nowrap text-[18px] tabular-nums text-ink @[358px]:text-[21px] @[560px]:text-[30px]"
          >${euros(hl, end.per_day)}</b
        >
      </span>
      <span class="block text-[15px] text-ink2"
        >${t(hl, `money.pace.${name}`)}</span
      >
      <b
        class="${cx(
          "block text-[14px] tabular-nums @[358px]:text-[15px] @[560px]:text-[18px]",
          TONE[reaches ? "good" : "reserved"].text,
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
