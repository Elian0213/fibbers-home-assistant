/* ================================================================== *
 * fibbers-week — "What do the next days look like?" The budget of the
 * next seven days from `sensor.household_day_budget`, today first, against
 * a usual day (the dashed line), with the income, bills, savings and
 * holidays on each. Columns on a phone, a list once the card is wide; a
 * day opens its window.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { billRowName } from "./finance/bill-groups";
import {
  budgetTone,
  readDayBudget,
  type DayBudget,
  type PlanDay,
} from "./finance/day-budget";
import { dayEvents, type DayEvent } from "./finance/day-events";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { compact, day, euros, signedEuros, weekday } from "./finance/format";
import { icon } from "./finance/icons";
import { cardTitle, TONE, type Tone } from "./finance/parts";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

// How far the highest amount fills a column, under the day's name, and a
// row, so the dashed line of a usual day is never at the very end.
const COLUMN_PCT = 66;
const ROW_PCT = 92;

// What fits in a column, in dots and in characters of an amount.
const MAX_DOTS = 4;
const MAX_CHARS = 5;

const EVENT: Record<DayEvent["kind"], { dot: string; pill: string }> = {
  income: { dot: "bg-accent", pill: TONE.good.soft },
  bill: { dot: "bg-amber", pill: TONE.reserved.soft },
  savings: { dot: "bg-blue", pill: TONE.savings.soft },
  holiday: { dot: "bg-muted", pill: "bg-hover text-ink" },
};

const dayOfMonth = (d: PlanDay): number => Number(d.date.slice(8, 10));

/** The amount in a column; a long one short and without its euro sign. */
function columnAmount(hl: unknown, n: number): string {
  const amount = euros(hl, n);
  if (amount.length <= MAX_CHARS) return amount;
  // "12.3k" is still too wide with a minus.
  return compact(hl, Math.abs(n) < 10_000 ? n : Math.round(n / 1000) * 1000);
}

/** One day, ready to draw. */
interface DayView {
  day: PlanDay;
  today: boolean;
  tone: Tone;
  events: DayEvent[];
  open: () => void;
}

/** The next seven days. */
@customElement("fibbers-week")
export class FibbersWeek extends FinanceCard {
  protected readonly grid = { rows: 5 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly surfaceClass = "";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-week" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The heading with a usual day, then the days in both layouts. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m) return this.empty(t(hl, "money.today.empty"));
      const usual = m.usualPerDay;
      const days = m.days.slice(0, 7).map((d, i) => this._view(m, d, i === 0));
      const top = Math.max(1, usual ?? 0, ...days.map((d) => d.day.budget));
      return html`${cardTitle(
          t(hl, "money.today.week"),
          usual
            ? html`<span class="flex items-center gap-2 text-[14px] text-ink2"
                ><span
                  class="w-5 border-t-2 border-dashed border-muted"
                  aria-hidden="true"
                ></span
                >${t(hl, "money.today.usual_line", {
                  amount: euros(hl, usual),
                })}</span
              >`
            : "",
        )}
        <ol
          class="m-0 mt-3 grid list-none grid-cols-7 gap-1.5 p-0 @[800px]:hidden"
        >
          ${days.map((d) => this._column(d, top, usual))}
        </ol>
        <ol class="m-0 mt-3 hidden list-none grid-cols-1 p-0 @[800px]:grid">
          ${days.map((d) => this._row(d, top, usual))}
        </ol>`;
    });
  }

  private _view(m: DayBudget, d: PlanDay, today: boolean): DayView {
    const hl = this.hass;
    return {
      day: d,
      today,
      // Today shows what is left, coloured by what it started with.
      tone: today
        ? budgetTone(m.today.budget, m.usualPerDay, m.today.left)
        : budgetTone(d.budget, m.usualPerDay),
      events: dayEvents(m, d),
      open: () =>
        openFinanceDialog(this, "day", {
          title: t(hl, "money.day.title", {
            amount: euros(hl, d.budget),
            day: day(hl, d.date),
          }),
          subtitle: d.holiday ?? undefined,
          params: { entity: this.entityId(), date: d.date },
        }),
    };
  }

  private _column(
    { day: d, today, tone, events, open }: DayView,
    top: number,
    usual: number | null,
  ): TemplateResult {
    const hl = this.hass;
    const { fill, soft } = TONE[tone];
    return html`<li class="min-w-0">
      <button
        type="button"
        class="${cx(
          "flex w-full flex-col gap-2 border-0 bg-transparent p-0 text-ink",
          pressable({ hover: "bright" }),
        )}"
        @click=${open}
      >
        <span
          class="relative flex h-[170px] w-full flex-col items-center overflow-hidden rounded-[14px] bg-card2 pt-2"
        >
          <span
            class="${cx(
              "absolute inset-x-0 bottom-0",
              today ? cx(fill, "text-bg") : soft,
            )}"
            style="height: max(34px, ${(COLUMN_PCT * d.budget) / top}%)"
          >
            <span
              class="absolute inset-x-0 bottom-2.5 text-center text-[13px] font-bold tracking-[-0.02em] tabular-nums"
              >${columnAmount(hl, d.budget)}</span
            >
          </span>
          ${
            usual
              ? html`<span
                  class="absolute inset-x-0 border-t-2 border-dashed border-muted"
                  style="bottom: ${(COLUMN_PCT * usual) / top}%"
                  aria-hidden="true"
                ></span>`
              : ""
          }
          <span
            class="${cx(
              "relative text-[13px]",
              today ? "font-semibold text-accent" : "text-ink2",
            )}"
            >${weekday(hl, d.date)}</span
          >
          <span class="relative text-[15px] font-semibold leading-tight"
            >${dayOfMonth(d)}</span
          >
        </span>
        <span class="flex h-2 gap-0.5 self-center" aria-hidden="true"
          >${events
            .slice(0, MAX_DOTS)
            .map(
              (e) =>
                html`<span
                  class="${cx("size-1.5 rounded-full", EVENT[e.kind].dot)}"
                ></span>`,
            )}</span
        >
        ${
          events.length
            ? html`<span class="sr-only"
                >${events
                  .map((e) => {
                    const { name, amount: sum } = this._words(e);
                    return `${name} ${sum}`.trim();
                  })
                  .join(", ")}</span
              >`
            : ""
        }
      </button>
    </li>`;
  }

  private _row(
    { day: d, today, tone, events, open }: DayView,
    top: number,
    usual: number | null,
  ): TemplateResult {
    const hl = this.hass;
    // Without the line of a usual day the highest day fills its bar.
    const full = usual ? ROW_PCT : 100;
    return html`<li class="border-b border-line last:border-b-0">
      <button
        type="button"
        class="${cx(
          "grid min-h-[62px] w-full grid-cols-[96px_minmax(0,1fr)_64px_440px_20px] items-center gap-x-5 border-0 bg-transparent px-0 py-2 text-left text-ink",
          pressable({ hover: "bright" }),
        )}"
        @click=${open}
      >
        <span class="${cx("text-[15px] font-semibold", today && "text-accent")}"
          >${
            today
              ? t(hl, "money.today.today")
              : `${weekday(hl, d.date)} ${dayOfMonth(d)}`
          }</span
        >
        <span class="min-w-0">
          <span
            class="relative block h-3 rounded-full bg-track"
            aria-hidden="true"
          >
            <span
              class="${cx("block h-full rounded-full", TONE[tone].fill)}"
              style="width: ${Math.max(4, (full * d.budget) / top)}%"
            ></span>
            ${
              usual
                ? html`<span
                    class="absolute -inset-y-1 border-l-2 border-dashed border-muted"
                    style="left: ${(full * usual) / top}%"
                  ></span>`
                : ""
            }
          </span>
        </span>
        <span
          class="${cx(
            "text-right text-[22px] font-bold tabular-nums",
            tone === "over" && "text-red",
          )}"
          >${euros(hl, d.budget)}</span
        >
        <span class="flex flex-wrap gap-1.5"
          >${events.map((e) => this._pill(e))}</span
        >
        ${icon("open", { cls: "text-ink2" })}
      </button>
    </li>`;
  }

  private _pill(e: DayEvent): TemplateResult {
    const { name, amount } = this._words(e);
    return html`<span
      class="${cx(
        "max-w-full truncate rounded-full px-2.5 py-1 text-[13px]",
        EVENT[e.kind].pill,
      )}"
      >${name}
      ${
        amount ? html`<b class="font-semibold tabular-nums">${amount}</b>` : ""
      }</span
    >`;
  }

  /** What an event is called, and its amount with a sign. */
  private _words(e: DayEvent): { name: string; amount: string } {
    const hl = this.hass;
    switch (e.kind) {
      case "income":
        return {
          name: t(hl, "money.day_note.income_expected", {
            person: e.income.person,
          }),
          amount: signedEuros(hl, e.income.amount),
        };
      case "bill":
        return {
          name: billRowName(hl, e.bill),
          amount: signedEuros(hl, -e.bill.total),
        };
      case "savings":
        return {
          name: t(hl, "money.flow.savings"),
          amount: signedEuros(hl, -e.amount),
        };
      default:
        return { name: e.name, amount: "" };
    }
  }
}
