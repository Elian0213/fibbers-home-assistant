/* "Are we on plan?" What the full days since payday could cost and what they did, and the last days
 * next to the plan of a day. A day opens its payments. */
import { html, type TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { bar, type Fill } from "@/foundation/bars";
import { cx, pressable } from "@/foundation/variants";

import { readDayBudget } from "../lib/day-budget";
import { DialogBody, openFinanceDialog } from "../lib/dialog-body";
import { day, euros, exactEuros } from "../lib/format";
import { icon } from "../lib/icons";
import type { PastDay, Plan } from "../lib/insights";
import { lead, rowSection } from "../lib/parts";
import { progressSays } from "../lib/sentences";
import { DAY_BUDGET } from "../lib/period-names";

@registerElement("fibbers-finance-progress")
export class FibbersFinanceProgress extends DialogBody {
  protected readonly defaultEntity = DAY_BUDGET;

  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      const plan = m?.insights?.plan;
      if (!plan) return this.empty(t(hl, "money.state.unknown"));
      const { days } = m.insights!;
      return html`${lead(progressSays(hl, plan, m.today.budget))}
      ${this._sum(plan)} ${days.length ? this._days(plan, days) : ""}`;
    });
  }

  private _sum({ planned, spent }: Plan): TemplateResult {
    const hl = this.hass;
    const most = Math.max(planned, spent, 1);
    const line = (name: string, amount: number, fill: Fill): TemplateResult =>
      html`<div class="grid grid-cols-1 gap-2">
        <p class="m-0 flex justify-between gap-3 text-body">
          <span>${t(hl, name)}</span
          ><b class="font-semibold tabular-nums">${exactEuros(hl, amount)}</b>
        </p>
        ${bar(amount / most, fill, { high: 20 })}
      </div>`;
    return html`<div class="grid grid-cols-1 gap-3">
      ${line("money.progress.planned", planned, "mint")}
      ${line("money.progress.spent", spent, spent > planned ? "orange" : "bar")}
    </div>`;
  }

  /** Each day next to the plan, the newest first. */
  private _days({ perDay }: Plan, days: PastDay[]): TemplateResult {
    const hl = this.hass;
    const known = days.filter((d) => d.known);
    const over = known.filter((d) => !d.within).length;
    const most = Math.max(perDay, ...days.map((d) => d.spent), 1);
    return html`<div>
      ${rowSection(
        t(hl, "money.progress.days"),
        known.length
          ? t(hl, "money.progress.over", { over, count: known.length })
          : "",
        // One grid, so every bar is as long as the others.
        html`<div
          class="grid grid-cols-[auto_minmax(0,1fr)_auto_18px] gap-x-2.5"
        >
          ${[...days].reverse().map((d) => this._day(d, perDay / most, most))}
        </div>`,
      )}
      <p class="m-0 mt-3 flex items-center gap-2 text-small text-muted">
        <span
          class="h-4 border-l-2 border-dashed border-ink"
          aria-hidden="true"
        ></span
        >${t(hl, "money.progress.line", { amount: euros(hl, perDay) })}
      </p>
    </div>`;
  }

  private _day(d: PastDay, at: number, most: number): TemplateResult {
    const hl = this.hass;
    const name = day(hl, d.date);
    const cls =
      "col-span-4 grid min-h-[49px] w-full grid-cols-subgrid items-center border-0 border-b border-solid border-line bg-transparent p-0 text-left text-[15px] text-ink last:border-b-0";
    if (!d.known && d.spent <= 0)
      return html`<div class="${cls}">
        <span>${name}</span>
        <span class="col-span-2 text-right text-muted"
          >${t(hl, "money.state.unknown")}</span
        >
      </div>`;
    const amount = exactEuros(hl, d.spent);
    const within = d.known ? "mint" : "bar2";
    return html`<button
      type="button"
      class="${cx(cls, pressable({ hover: "bright" }))}"
      @click=${() =>
        openFinanceDialog(this, "payments", {
          title: t(hl, d.known ? "money.day.title" : "money.week.so_far_on", {
            amount,
            day: name,
          }),
          params: { start: d.date, end: d.date, line: "spent" },
        })}
    >
      <span class="whitespace-nowrap">${name}</span>
      ${bar(d.spent / most, d.known && !d.within ? "orange" : within, { at, high: 20 })}
      <b class="text-right font-semibold tabular-nums"
        >${amount}${
          d.known
            ? ""
            : html`<span class="block text-[13px] font-normal text-muted"
                >${t(hl, "money.week.so_far")}</span
              >`
        }</b
      >
      ${icon("open", { cls: "text-muted" })}
    </button>`;
  }
}
