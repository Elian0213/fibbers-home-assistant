/* "What can we spend today?" From `sensor.household_day_budget`: a ring with what is
 * left of today's budget and what isn't booked yet, or else up to when the payments are
 * in, which opens the sum behind it, the days to payday, whether an income still has to
 * be recognised as the salary, and a button to see what buying something would do. */
import { html, type TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import type { ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { ringShape, type Fill } from "@/foundation/bars";
import { cx, pressable } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { shareBlocks } from "./lib/blocks";
import { readDayBudget, salaryBefore, type DayBudget } from "./lib/day-budget";
import { openFinanceDialog } from "./lib/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { date, day, euros } from "./lib/format";
import { icon } from "./lib/icons";
import { TONE } from "./lib/parts";
import { openQuestions } from "./lib/questions-focus";
import { whyWindow } from "./lib/windows";
import { DAY_BUDGET } from "./lib/period-names";

interface TodayConfig extends FinanceCardConfig {
  /** Where the open questions are, usually the Accounts page. */
  tap_action?: ActionConfig;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "tap_action", selector: { ui_action: {} } },
];

const RING = { size: 240, thick: 8, gap: 7.5 };
const BLOCKS = 48;

// Longer amounts, like "−€1,235", get a smaller size to stay in the ring.
const LONG_AMOUNT = 5;

@registerCard(
  "fibbers-today",
  "Fibbers Today",
  "What is left of today's budget, as a ring, and the days to payday. Calculate what buying something would do. Needs Fibbers Bridge.",
  { docs: "cards-finance-today", preview: false },
)
export class FibbersToday extends FinanceCard<TodayConfig> {
  protected readonly grid = { rows: 7 };

  protected readonly defaultEntity = DAY_BUDGET;

  protected readonly surfaceClass = "";

  static getStubConfig(): TodayConfig {
    return { type: "custom:fibbers-today" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(hl, "money.today.empty"));
      return html`<div class="flex flex-col items-center gap-4">
        ${this._ring(m)} ${this._payday(m)} ${this._check(m)}
        <button
          type="button"
          class="${cx(
            "min-h-[48px] w-full whitespace-nowrap rounded-box border-0 bg-mint px-6 text-[15px] font-semibold text-bg",
            pressable({ hover: "bright" }),
          )}"
          @click=${() =>
            openFinanceDialog(this, "spend", {
              title: t(hl, "money.today.spend"),
              subtitle: t(hl, "money.spend.question"),
              params: { entity: this.entityId() },
            })}
        >
          ${t(hl, "money.today.spend")}
        </button>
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
        "rounded-box border-0 bg-transparent p-0 text-ink",
        pressable({ hover: "bright" }),
      )}"
      @click=${() =>
        openFinanceDialog(this, "why", whyWindow(hl, m, this.entityId()))}
    >
      <div
        class="relative grid shrink-0 place-items-center"
        style="width: 252px; height: 252px"
      >
        <span
          class="absolute inset-0 grid place-items-center"
          role="img"
          aria-label=${t(hl, "money.today.spent_of", {
            spent: euros(hl, spent),
            budget: euros(hl, budget),
          })}
          >${ringShape(this._blocks(m), RING)}</span
        >
        <div class="relative text-center">
          <span class="block text-[15px] font-semibold text-muted"
            >${t(hl, "money.today.title")}</span
          >
          <span
            class="${cx(
              "block font-number leading-none tabular-nums",
              amount.length > LONG_AMOUNT ? "text-[48px]" : "text-[64px]",
              left < 0 ? "text-orange" : "text-ink",
            )}"
            >${amount}</span
          >
          <span class="mt-2 block text-small text-muted"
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
      ? html`<span class="mt-1 block text-caption text-muted">${text}</span>`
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

  /** What is left as a part of the ring; all of it when over. */
  private _blocks({ today: { budget, left } }: DayBudget): Fill[] {
    if (left < 0) return shareBlocks(1, BLOCKS, "orange");
    return shareBlocks(budget > 0 ? left / budget : 0, BLOCKS, "mint");
  }

  private _payday(m: DayBudget): TemplateResult | string {
    if (!m.flow) return "";
    const more = [this._change(m), this._otherSalary(m)].filter(Boolean);
    return html`<p
      class="m-0 text-center text-[20px] font-bold leading-tight text-ink"
    >
      ${t(this.hass, "money.today.payday", { count: m.flow.days })}${more.map(
        (line) =>
          html`<span
            class="mt-1 block text-small font-normal leading-tight text-muted"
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
      TONE.over.text,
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
          ${inner}${icon("open", { cls: "text-muted" })}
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
