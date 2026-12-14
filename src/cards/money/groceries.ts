/* ================================================================== *
 * fibbers-groceries — one category (default boodschappen) in two views.
 * Month: spending added up day by day against a straight schedule line, how far
 * ahead or behind that is, what is left per day and what went this week.
 * Week: the rolling weekly budget, the "one shop a week" agreement (the second
 * visit turns amber) and the streak of weeks under budget.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  FINANCE_SCHEMA,
  fmtEuro,
  isoDay,
  type Category,
  type FinanceConfig,
  type FinanceModel,
} from "./model";
import { MoneyCard, catName, heading } from "./money-card";
import { schedule, weeklyBudget } from "./period";

export interface GroceriesConfig extends FinanceConfig {
  category?: string;
  view?: "month" | "week";
  /** Visits a week the agreement allows (default 1). */
  visits_per_week?: number;
  /** Optional: state = weeks under budget in a row, `weeks: [{ label, spent, budget }]`. */
  streak_entity?: string;
}

const SCHEMA = [
  { name: "category", selector: { text: {} } },
  {
    name: "view",
    selector: {
      select: {
        options: [
          { value: "month", label: "Month" },
          { value: "week", label: "Week" },
        ],
      },
    },
  },
  { name: "visits_per_week", selector: { number: { min: 1, max: 7 } } },
  { name: "streak_entity", selector: { entity: { domain: "sensor" } } },
  ...FINANCE_SCHEMA,
];

const W = 320;
const H = 120;

// Monday 00:00 of the week `d` is in.
const weekStart = (d: Date): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

interface WeekBar {
  label: string;
  spent: number;
  budget: number;
}

/** One category (default groceries) per month or per week. */
@customElement("fibbers-groceries")
export class FibbersGroceries extends MoneyCard<GroceriesConfig> {
  @state() private _view?: "month" | "week";

  static getStubConfig(): GroceriesConfig {
    return { type: "custom:fibbers-groceries" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _cat(m: FinanceModel): Category {
    const key = this.config.category || "boodschappen";
    return (
      m.flex.find((c) => c.key === key) || {
        key,
        fixed: false,
        budget: 0,
        spent: 0,
        transactions: [],
      }
    );
  }

  private _thisWeek(m: FinanceModel, c: Category) {
    const from = isoDay(weekStart(m.now));
    return c.transactions.filter((tx) => tx.date.slice(0, 10) >= from);
  }

  private _month(m: FinanceModel, c: Category): TemplateResult {
    const hl = this.hass;
    const { day, days, daysLeft, start } = m.period;
    // Cumulative spend per period day, up to today.
    const perDay = new Array(days).fill(0);
    c.transactions.forEach((tx) => {
      const d = Date.parse(tx.date.slice(0, 10));
      const i = Math.round((d - start.getTime()) / 86400e3);
      if (i >= 0 && i < days) perDay[i] += Number(tx.amount);
    });
    const cum: number[] = [];
    perDay.slice(0, day).reduce((a, v) => {
      cum.push(a + v);
      return a + v;
    }, 0);
    const top = Math.max(c.budget, c.spent, 1) * 1.08;
    const x = (i: number): number => (i / Math.max(1, days - 1)) * W;
    const y = (v: number): number => H - 4 - (v / top) * (H - 8);
    const line = cum.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
    const diff = schedule(c.budget, day, days) - c.spent;
    const ahead = diff >= 0;
    const week = this._thisWeek(m, c).reduce(
      (a, tx) => a + Number(tx.amount),
      0,
    );
    return html`
      <div class="flex items-center gap-2">
        <span
          class="${cx(
            "rounded-full px-2 py-0.5 text-[12px] font-semibold",
            ahead ? "bg-accentbg text-accenttx" : "bg-amberbg text-ambertx",
          )}"
          >${t(hl, ahead ? "finance.ahead" : "finance.behind", {
            amount: fmtEuro(hl, Math.abs(diff)),
          })}</span
        >
        <span class="text-[12px] tabular-nums text-muted"
          >${fmtEuro(hl, c.spent)} / ${fmtEuro(hl, c.budget)}</span
        >
      </div>
      <svg
        viewBox="0 0 ${W} ${H}"
        class="w-full"
        role="img"
        aria-label=${t(hl, ahead ? "finance.ahead" : "finance.behind", {
          amount: fmtEuro(hl, Math.abs(diff)),
        })}
      >
        ${svg`<line x1="0" y1=${y(0)} x2=${W} y2=${y(c.budget)} stroke="var(--color-muted)"
            stroke-width="1.5" stroke-dasharray="4 4"></line>
          <path d=${line} fill="none" stroke=${ahead ? "var(--color-accent)" : "var(--color-amber)"}
            stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"></path>
          ${
            cum.length
              ? svg`<circle cx=${x(cum.length - 1)} cy=${y(cum[cum.length - 1])} r="4"
            fill=${ahead ? "var(--color-accent)" : "var(--color-amber)"}></circle>`
              : nothing
          }`}
      </svg>
      <div class="grid grid-cols-2 gap-2">
        <div class="rounded-[10px] bg-card2 px-3 py-2">
          <div class="text-[11px] text-muted">
            ${t(hl, "finance.per_day_left")}
          </div>
          <div class="text-[15px] font-semibold tabular-nums text-ink">
            ${fmtEuro(hl, Math.max(0, (c.budget - c.spent) / daysLeft), 2)}
          </div>
        </div>
        <div class="rounded-[10px] bg-card2 px-3 py-2">
          <div class="text-[11px] text-muted">
            ${t(hl, "finance.this_week")}
          </div>
          <div class="text-[15px] font-semibold tabular-nums text-ink">
            ${fmtEuro(hl, week)}
          </div>
        </div>
      </div>
    `;
  }

  private _week(m: FinanceModel, c: Category): TemplateResult {
    const hl = this.hass;
    const weekly = weeklyBudget(c.budget - c.spent, m.period.daysLeft);
    const visits = this._thisWeek(m, c);
    const spentWeek = visits.reduce((a, tx) => a + Number(tx.amount), 0);
    const allowed = this.config.visits_per_week || 1;
    const streakSt = this.config.streak_entity
      ? this.hass?.states[this.config.streak_entity]
      : undefined;
    const past: WeekBar[] = Array.isArray(streakSt?.attributes.weeks)
      ? (streakSt.attributes.weeks as WeekBar[]).slice(-4)
      : [];
    const bars: WeekBar[] = [
      ...past,
      { label: t(hl, "finance.now"), spent: spentWeek, budget: weekly },
    ];
    const top = Math.max(1, ...bars.map((b) => Math.max(b.spent, b.budget)));
    return html`
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-[22px] font-semibold tabular-nums text-ink"
          >${fmtEuro(hl, Math.max(0, weekly - spentWeek))}</span
        >
        <span class="text-[12px] text-muted"
          >${t(hl, "finance.week_left_of", { amount: fmtEuro(hl, weekly) })}</span
        >
      </div>
      <div class="grid gap-1.5">
        <div class="text-[11px] font-medium text-muted">
          ${t(hl, "finance.one_shop", { n: allowed })}
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${
            visits.length
              ? visits.map(
                  (tx, i) =>
                    html`<span
                      class="${cx(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px]",
                        i < allowed
                          ? "bg-accentbg text-accenttx"
                          : "bg-amberbg text-ambertx",
                      )}"
                      >${tx.shop || t(hl, "finance.unknown_shop")} ·
                      ${fmtEuro(hl, Number(tx.amount))}</span
                    >`,
                )
              : html`<span class="text-[12px] text-muted"
                  >${t(hl, "finance.no_visits")}</span
                >`
          }
        </div>
      </div>
      ${
        streakSt
          ? html`<div class="grid gap-1.5">
              <div class="text-[11px] font-medium text-muted">
                ${t(hl, "finance.streak", { count: Number(streakSt.state) || 0 })}
              </div>
              <div class="flex h-16 items-end gap-2">
                ${bars.map(
                  (b, i) =>
                    html`<div
                      class="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    >
                      <div
                        class="${cx(
                          "w-full rounded-t-[4px]",
                          b.spent > b.budget ? "bg-amber" : "bg-accent",
                          i === bars.length - 1 && "opacity-70",
                        )}"
                        style="height:${Math.max(4, (b.spent / top) * 100)}%"
                        role="img"
                        aria-label=${`${b.label}: ${fmtEuro(hl, b.spent)} / ${fmtEuro(hl, b.budget)}`}
                      ></div>
                    </div>`,
                )}
              </div>
              <div class="flex gap-2 text-center text-[10px] text-muted">
                ${bars.map((b) => html`<span class="flex-1 truncate">${b.label}</span>`)}
              </div>
            </div>`
          : nothing
      }
    `;
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const c = this._cat(m);
    const view = this._view || this.config.view || "month";
    const tab = (v: "month" | "week") =>
      html`<button
        type="button"
        class="${cx(
          "h-11 flex-1 rounded-[9px] px-3 text-[13px] font-medium",
          view === v
            ? "bg-card text-ink shadow-[0_1px_3px_rgba(0,0,0,.25)]"
            : cx("text-ink2", pressable({ hover: "text" })),
        )}"
        aria-pressed=${view === v ? "true" : "false"}
        @click=${() => {
          this._view = v;
        }}
      >
        ${t(hl, `finance.view_${v}`)}
      </button>`;
    return html`
      ${heading("solar:cart-large-2-bold-duotone", catName(hl, c.key))}
      <div class="flex gap-1 rounded-[12px] bg-card2 p-1" role="group">
        ${tab("month")} ${tab("week")}
      </div>
      ${view === "week" ? this._week(m, c) : this._month(m, c)}
    `;
  }
}
