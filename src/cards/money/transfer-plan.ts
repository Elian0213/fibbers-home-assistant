/* ================================================================== *
 * fibbers-transfer-plan — "When do we move how much?" The transfers to
 * savings until the goal date: what this period still has to save, then one
 * per payday, the next one marked.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros, weekday } from "./finance/format";
import { cardTitle, pill } from "./finance/parts";
import { readSavings, type Goal, type Payday } from "./finance/savings";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** The transfers to savings, payday by payday. */
@customElement("fibbers-transfer-plan")
export class FibbersTransferPlan extends FinanceCard {
  protected readonly grid = { rows: 7 };

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-transfer-plan" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question and a row per payday until the goal date. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const goal = readSavings(st.state, st.attributes)?.goal;
      if (!goal) return this.empty(t(hl, "money.goal.no_goal"));
      const now = goal.neededThisPeriod > 0;
      if (!goal.paydays.length && !now)
        return this.empty(t(hl, "money.transfers.none"));
      return html`${cardTitle(
          t(hl, "money.transfers.title"),
          html`<span class="text-[13px] text-ink2"
            >${t(hl, "money.transfers.hint")}</span
          >`,
        )}
        <ol class="m-0 grid list-none gap-2 p-0">
          ${
            now
              ? this._row(
                  t(hl, "money.transfers.now"),
                  goal.neededThisPeriod,
                  t(hl, "money.flow.savings_left"),
                  true,
                )
              : ""
          }
          ${goal.paydays.map((p, i) => this._payday(goal, p, i, !now && i === 0))}
        </ol>`;
    });
  }

  // Fallback until Fibbers Bridge reports a transfer schedule: every
  // remaining payday moves what the goal needs per payday. Done transfers
  // and the savings after each are not known, so they are not drawn.
  private _payday(
    goal: Goal,
    p: Payday,
    i: number,
    next: boolean,
  ): TemplateResult {
    const hl = this.hass;
    let sub = "";
    if (i === 0)
      sub = t(hl, "money.transfers.from", {
        day: weekday(hl, p.date),
        person: p.person,
      });
    else if (i === goal.paydays.length - 1) sub = t(hl, "money.transfers.last");
    return this._row(date(hl, p.date), goal.neededPerPayday, sub, next);
  }

  private _row(
    when: string,
    amount: number,
    sub: string,
    next: boolean,
  ): TemplateResult {
    const hl = this.hass;
    return html`<li
      class="${cx(
        "flex items-center gap-3.5 rounded-[14px] border px-3.5 py-3",
        next ? "border-accentline bg-accentbg" : "border-line bg-card2",
      )}"
    >
      <span
        class="${cx(
          "size-7 shrink-0 rounded-full border-2",
          next ? "border-accent" : "border-line",
        )}"
        aria-hidden="true"
      ></span>
      <span class="w-16 shrink-0 text-[14px] font-semibold text-ink"
        >${when}</span
      >
      <span class="min-w-0 flex-1">
        <span class="text-[15px] font-semibold text-ink"
          >${t(hl, "money.transfers.move", {
            amount: euros(hl, amount),
          })}</span
        >
        ${next ? pill(t(hl, "money.transfers.next"), "good") : ""}
        ${
          sub
            ? html`<span class="mt-0.5 block text-[13px] text-ink2"
                >${sub}</span
              >`
            : ""
        }
      </span>
    </li>`;
  }
}
