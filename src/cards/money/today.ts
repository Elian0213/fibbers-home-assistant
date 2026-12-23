/* ================================================================== *
 * fibbers-today — "What can we spend today?" From
 * `sensor.household_day_budget`: a ring with what is left of today's
 * budget and what isn't booked yet, or else up to when the payments are in,
 * which opens the sum behind it,
 * the days to payday, whether an income still has to be recognised as the
 * salary, and a button to see what buying something would do.
 * ================================================================== */
import { html, svg, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import type { ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { canPreview } from "./bank-api";
import {
  budgetTone,
  readDayBudget,
  salaryBefore,
  type DayBudget,
} from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, day, euros } from "./finance/format";
import { icon } from "./finance/icons";
import { TONE, type Tone } from "./finance/parts";
import { openQuestions } from "./finance/questions-focus";
import { whyWindow } from "./finance/windows";

export interface TodayConfig extends FinanceCardConfig {
  /** Where the open questions are, usually the Accounts page. */
  tap_action?: ActionConfig;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "tap_action", selector: { ui_action: {} } },
];

const RADIUS = 46;
const AROUND = 2 * Math.PI * RADIUS;

/** The ring's stroke per tone, which Tailwind has no class for. */
const STROKE: Partial<Record<Tone, string>> = {
  good: "var(--color-accent)",
  reserved: "var(--color-amber)",
  over: "var(--color-red)",
};

// Longer amounts, like "−€1,235", get a smaller size to stay in the ring.
const LONG_AMOUNT = 5;

/** What is left of today's budget. */
@customElement("fibbers-today")
export class FibbersToday extends FinanceCard<TodayConfig> {
  protected readonly grid = { rows: 7 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly surfaceClass = "";

  static getStubConfig(): TodayConfig {
    return { type: "custom:fibbers-today" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The ring, the days to payday and the button. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(hl, "money.today.empty"));
      return html`<div class="flex flex-col items-center gap-4">
        ${this._ring(m)} ${this._payday(m)} ${this._check(m)}
        ${
          canPreview(hl)
            ? html`<button
                type="button"
                class="${cx(
                  "min-h-[48px] w-full whitespace-nowrap rounded-[14px] border-0 bg-accent px-6 text-[15px] font-semibold text-bg",
                  pressable({ hover: "bright" }),
                )}"
                @click=${() =>
                  openFinanceDialog(this, "spend", {
                    title: t(hl, "money.today.spend"),
                    params: { entity: this.entityId() },
                  })}
              >
                ${t(hl, "money.today.spend")}
              </button>`
            : ""
        }
      </div>`;
    });
  }

  private _ring(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const { budget, spent, left } = m.today;
    const amount = euros(hl, left);
    return html`<button
      type="button"
      class="${cx(
        "rounded-full border-0 bg-transparent p-0 text-ink",
        pressable({ hover: "bright" }),
      )}"
      @click=${() =>
        openFinanceDialog(this, "why", whyWindow(hl, m, this.entityId()))}
    >
      <div
        class="relative grid shrink-0 place-items-center"
        style="width: 252px; height: 252px"
      >
        <svg
          viewBox="0 0 100 100"
          class="absolute inset-0 size-full -rotate-90"
          role="img"
          aria-label=${t(hl, "money.today.spent_of", {
            spent: euros(hl, spent),
            budget: euros(hl, budget),
          })}
        >
          ${this._circle("var(--color-track)", 1)}${this._left(m)}
        </svg>
        <div class="relative text-center">
          <span class="block text-[15px] font-semibold text-ink2"
            >${t(hl, "money.today.title")}</span
          >
          <span
            class="${cx(
              "block font-bold leading-none tracking-[-0.04em] tabular-nums",
              amount.length > LONG_AMOUNT ? "text-[42px]" : "text-[64px]",
              left < 0 ? "text-red" : "text-ink",
            )}"
            >${amount}</span
          >
          <span class="mt-2 block text-[14px] text-ink2"
            >${t(hl, "money.today.of", { amount: euros(hl, budget) })}</span
          >
          ${this._bank(m)}
          <span class="sr-only">${t(hl, "money.today.why")}</span>
        </div>
      </div>
    </button>`;
  }

  /**
   * The bank reports a day later: what is paid and not booked yet, or up to
   * when the payments are in.
   */
  private _bank(m: DayBudget): TemplateResult | string {
    const text = this._unbooked(m) || this._reported(m);
    return text
      ? html`<span class="mt-1 block text-[12px] text-ink2">${text}</span>`
      : "";
  }

  // Cents alone would be "€0 not booked yet".
  private _unbooked({ unbooked }: DayBudget): string {
    return unbooked && Math.round(unbooked.total) > 0
      ? t(this.hass, "money.today.unbooked", {
          amount: euros(this.hass, unbooked.total),
        })
      : "";
  }

  private _reported({ reported }: DayBudget): string {
    if (!reported) return "";
    const hl = this.hass;
    return reported.yesterday
      ? t(hl, "money.today.up_to_yesterday")
      : t(hl, "money.today.up_to", { day: day(hl, reported.until) });
  }

  /** What is left as a part of the ring; all of it, in red, when over. */
  private _left({ today, usualPerDay }: DayBudget): unknown {
    const { budget, left } = today;
    // Nothing at all, as the round ends would still show as a dot.
    if (left === 0) return "";
    const tone = budgetTone(budget, usualPerDay, left);
    const share = left < 0 || left > budget ? 1 : left / budget;
    return this._circle(STROKE[tone] ?? "", share);
  }

  private _circle(stroke: string, share: number): unknown {
    return svg`<circle
      cx="50"
      cy="50"
      r=${RADIUS}
      fill="none"
      stroke=${stroke}
      stroke-width="8"
      stroke-linecap="round"
      stroke-dasharray="${share * AROUND} ${AROUND}"
    ></circle>`;
  }

  private _payday(m: DayBudget): TemplateResult | string {
    if (!m.flow) return "";
    const more = [this._change(m), this._otherSalary(m)].filter(Boolean);
    return html`<p
      class="m-0 text-center text-[20px] font-bold leading-tight text-ink"
    >
      ${t(this.hass, "money.today.payday", { count: m.flow.days })}${more.map(
        (line) =>
          html`<span class="mt-1 block text-[14px] font-normal text-ink2"
            >${line}</span
          >`,
      )}
    </p>`;
  }

  /** Someone else is paid before payday. */
  private _otherSalary(m: DayBudget): string {
    const next = salaryBefore(m);
    return next
      ? t(this.hass, "money.today.salary", {
          person: next.person,
          count: next.days,
        })
      : "";
  }

  /** An income may be the salary: leads to the question about it. */
  private _check({ incomeCheck }: DayBudget): TemplateResult | string {
    if (!incomeCheck) return "";
    const action = this.config.tap_action;
    const cls = cx(
      "flex min-h-[var(--fib-hit)] items-center gap-2 text-[15px] font-semibold",
      TONE.reserved.text,
    );
    const inner = html`${icon("question", { size: 20 })}
    ${t(this.hass, "money.today.check")}`;
    return action
      ? html`<button
          type="button"
          class="${cx(
            cls,
            "border-0 bg-transparent px-3",
            pressable({ hover: "bright" }),
          )}"
          @click=${() => openQuestions(action, this)}
        >
          ${inner}${icon("open", { cls: "text-ink2" })}
        </button>`
      : html`<p class="${cx("m-0", cls)}">${inner}</p>`;
  }

  /** What the coming days get, when that isn't today's budget. */
  private _change({ today, explanation, calculation }: DayBudget): string {
    const hl = this.hass;
    if (today.left < 0) {
      const perDay = explanation?.params?.per_day_from_tomorrow;
      return typeof perDay === "number"
        ? t(hl, "money.today.tomorrow", { amount: euros(hl, perDay) })
        : "";
    }
    const next = calculation?.parts[1];
    return next
      ? t(hl, "money.today.until", {
          amount: euros(hl, today.budget),
          date: date(hl, next.start),
        })
      : "";
  }
}
