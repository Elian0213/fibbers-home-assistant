/* ================================================================== *
 * fibbers-finance-progress — the window behind "over plan" and "under
 * plan": what the full days since payday could cost and what they did,
 * what that does to the budget of a day, and the last days with their
 * amounts. A day opens its payments.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import { readDayBudget } from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import { day, exactEuros, signedEuros } from "../finance/format";
import {
  verdict,
  VERDICT_TONE,
  type PastDay,
  type Plan,
} from "../finance/insights";
import { row, rowSection, sumRow } from "../finance/parts";

/** The plan since payday, and what was spent. */
@customElement("fibbers-finance-progress")
export class FibbersFinanceProgress extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** The sum, then the days. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      const plan = m?.insights?.plan;
      if (!plan) return this.empty(t(hl, "money.state.unknown"));
      const { days } = m.insights!;
      return html`${this._sum(plan, m.today.budget)}
      ${
        days.length
          ? rowSection(
              t(hl, "money.progress.days", { count: days.length }),
              "",
              [...days].reverse().map((d) => this._day(d)),
            )
          : ""
      }`;
    });
  }

  private _sum(plan: Plan, now: number): TemplateResult {
    const hl = this.hass;
    return html`<div class="grid grid-cols-1 gap-3">
      ${sumRow(
        t(hl, "money.progress.planned", {
          count: plan.days,
          amount: exactEuros(hl, plan.perDay),
        }),
        exactEuros(hl, plan.planned),
      )}
      ${sumRow(
        t(hl, "money.summary.spent"),
        signedEuros(hl, -plan.spent, true),
      )}
      ${sumRow(
        t(hl, "money.progress.difference"),
        signedEuros(hl, plan.difference, true),
        VERDICT_TONE[verdict(plan)],
        true,
      )}
      <p class="m-0 text-[14px] leading-normal text-ink2">
        ${t(hl, "money.progress.budget", {
          amount: exactEuros(hl, plan.perDay),
          now: exactEuros(hl, now),
        })}
      </p>
    </div>`;
  }

  private _day(d: PastDay): TemplateResult {
    const hl = this.hass;
    const name = day(hl, d.date);
    if (!d.known && d.spent <= 0)
      return row(name, t(hl, "money.state.unknown"), {
        tone: "text-ink2",
        end: "none",
      });
    // What isn't complete is not in the sum above.
    const amount = exactEuros(hl, d.spent);
    const said = d.known
      ? amount
      : t(hl, "money.week.amount_so_far", { amount });
    return row(name, said, {
      end: "open",
      onTap: () =>
        this.openOver("payments", {
          title: t(hl, d.known ? "money.day.title" : "money.week.so_far_on", {
            amount,
            day: name,
          }),
          params: { start: d.date, end: d.date, line: "spent" },
        }),
    });
  }
}
