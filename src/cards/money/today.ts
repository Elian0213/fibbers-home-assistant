/* ================================================================== *
 * fibbers-today — "What can we spend today and this week?" From
 * `sensor.household_day_budget`: what is left today, one sentence on what
 * it means (and how long the money lasts at the usual pace, in amber, when
 * the budget is far below that), a "Why this amount?" dialog, and the next
 * seven days as a strip; a day opens its own dialog. Takes over fibbers-day-budget and
 * fibbers-week-budget.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  isTight,
  readDayBudget,
  type DayBudget,
  type PlanDay,
} from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, day, euros, weekday } from "./finance/format";
import { messageText } from "./finance/labels";
import { actionButton, TONE, type Tone } from "./finance/parts";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

// The strip's bars, in px: the tallest day fills the track.
const BAR_PX = 84;

/** How much can be spent today, and the coming week. */
@customElement("fibbers-today")
export class FibbersToday extends FinanceCard {
  protected readonly grid = { rows: 5 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-today" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The hero and the week, side by side once the card is wide. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(this.hass, "money.today.empty"));
      return html`<div
        class="grid gap-8 @[720px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
      >
        ${this._hero(m)} ${this._week(m.days.slice(0, 7))}
      </div>`;
    });
  }

  private _hero(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const { today, belowUsual } = m;
    const over = today.left < 0;
    let tone: Tone = belowUsual ? "reserved" : "good";
    if (over) tone = "over";
    const fill =
      today.budget > 0
        ? Math.min(100, (today.spent / today.budget) * 100)
        : 100;
    // Spent and budget live in the bar and the why dialog; the sentence
    // says what the amount means, so the hero keeps to three numbers.
    const why = m.explanation
      ? messageText(hl, "explanation", m.explanation)
      : t(hl, "money.today.spent_of", {
          spent: euros(hl, today.spent),
          budget: euros(hl, today.budget),
        });
    const said = over
      ? `${t(hl, "money.today.over", { amount: euros(hl, -today.left) })} ${why}`
      : why;
    return html`<div class="flex min-w-0 flex-col gap-2.5">
      <h2 class="m-0 text-[14px] font-normal text-ink2">
        ${t(hl, "money.today.title")}
      </h2>
      <div
        class="${cx(
          "text-[64px] font-bold leading-none tracking-[-0.03em] tabular-nums",
          TONE[tone].text,
        )}"
      >
        ${euros(hl, today.left)}
      </div>
      <div
        class="h-2 max-w-[360px] overflow-hidden rounded-full bg-track"
        role="meter"
        aria-label=${t(hl, "money.today.meter")}
        aria-valuemin="0"
        aria-valuemax=${Math.round(today.budget)}
        aria-valuenow=${Math.round(Math.min(today.spent, today.budget))}
      >
        <div
          class="${cx("h-full rounded-full", TONE[tone].fill)}"
          style="width:${fill}%"
        ></div>
      </div>
      <p class="m-0 max-w-[440px] text-[15px] leading-normal text-ink2">
        ${said}
      </p>
      ${
        belowUsual
          ? html`<p
              class="m-0 max-w-[440px] text-[15px] leading-normal text-ink"
            >
              ${t(hl, "money.today.below_usual", {
                amount: euros(hl, belowUsual.perDay),
                date: date(hl, belowUsual.lastsUntil),
              })}
            </p>`
          : ""
      }
      <div>
        ${actionButton(t(hl, "money.today.why"), () =>
          openFinanceDialog(this, "why", {
            title: t(hl, "money.why.title", { amount: euros(hl, today.left) }),
            params: { entity: this.entityId() },
          }),
        )}
      </div>
    </div>`;
  }

  private _week(days: PlanDay[]): TemplateResult {
    const hl = this.hass;
    const top = Math.max(1, ...days.map((d) => d.budget));
    return html`<div class="flex min-w-0 flex-col gap-3">
      <div class="flex items-baseline justify-between gap-2">
        <h3 class="m-0 text-[15px] font-semibold text-ink">
          ${t(hl, "money.today.week")}
        </h3>
        <span class="text-[12.5px] text-ink2"
          >${t(hl, "money.today.week_hint")}</span
        >
      </div>
      <div class="fib-scroll overflow-x-auto">
        <div class="grid grid-cols-[repeat(7,minmax(60px,1fr))] gap-2">
          ${days.map((d, i) => this._day(d, i === 0, top))}
        </div>
      </div>
    </div>`;
  }

  private _day(d: PlanDay, today: boolean, top: number): TemplateResult {
    const hl = this.hass;
    const tight = isTight(d);
    const note = messageText(hl, "day_note", d.note);
    return html`<button
      type="button"
      class="${cx(
        "flex min-h-[176px] flex-col items-center gap-1.5 rounded-[14px] border px-1 pb-3 pt-2.5 text-ink",
        today ? "border-accentline bg-accentbg" : "border-line bg-card2",
        pressable({ hover: "bright" }),
      )}"
      aria-label=${t(hl, "money.today.day_label", {
        day: day(hl, d.date),
        amount: euros(hl, d.budget),
        note,
      })}
      @click=${() =>
        openFinanceDialog(this, "day", {
          title: day(hl, d.date),
          subtitle: note,
          params: { entity: this.entityId(), date: d.date },
        })}
    >
      <span class="text-[12px] text-ink2">${weekday(hl, d.date)}</span>
      <span class="text-[13px] font-semibold">${date(hl, d.date)}</span>
      <span class="flex w-[22px] items-end" style="height:${BAR_PX}px">
        <span
          class="${cx("block w-full rounded-md", TONE[tight ? "reserved" : "good"].fill)}"
          style="height:${Math.max(0, (d.budget / top) * BAR_PX)}px"
        ></span>
      </span>
      <span class="text-[16px] font-bold tabular-nums"
        >${euros(hl, d.budget)}</span
      >
      <span class="min-h-[14px] text-center text-[11px] leading-tight text-ink2"
        >${note}</span
      >
    </button>`;
  }
}
