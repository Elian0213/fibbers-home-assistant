/* ================================================================== *
 * day-budget-views — the templates of fibbers-day-budget: today's hero,
 * the three figures, the per-day panel (coming or last week) and the money
 * tiles with the "only the essentials" notice. Pure functions of their
 * inputs; the element owns the state and the layout CSS (.figures, .hero,
 * .days, .day, .money).
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";
import "@shared/icon";

import { dateRange, dayLabel } from "./bank-format";
import { signedEuro, statTile } from "./bank-views";
import {
  overBy,
  type BudgetDay,
  type DayBudget,
  type SpentDay,
} from "./day-budget-model";
import type { EssentialsNotice } from "./household-money-model";
import { fmtEuro } from "./model";
import { sensorText } from "./sensor-text";

type Hl = HomeAssistant | undefined;

/** Which week the per-day panel shows. */
export type DayView = "coming" | "last";

const PREFIX = "money.day_budget";

const note = (hl: Hl, d: BudgetDay): string =>
  sensorText(hl, `${PREFIX}.note`, d.note.key, d.note.params);

/** Left today as the one big number, with what was spent and how far over. */
function hero(hl: Hl, m: DayBudget): TemplateResult {
  const over = overBy(m.today.spent, m.today.budget);
  return html`<div class="hero grid content-start gap-1">
    <div class="text-[13px] text-ink2">${t(hl, `${PREFIX}.today`)}</div>
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span class="text-[34px] font-semibold leading-none tabular-nums text-ink"
        >${fmtEuro(hl, Math.max(0, m.today.left))}</span
      >
      ${
        over > 0
          ? html`<span class="text-[12px] tabular-nums text-amber"
              >${t(hl, `${PREFIX}.spent_over`, {
                spent: fmtEuro(hl, m.today.spent),
                over: fmtEuro(hl, over),
              })}</span
            >`
          : nothing
      }
    </div>
  </div>`;
}

/** Today, tomorrow and the week from tomorrow. */
export const figuresView = (hl: Hl, m: DayBudget): TemplateResult =>
  html`<div class="figures">
    ${hero(hl, m)}
    ${statTile(t(hl, `${PREFIX}.tomorrow`), fmtEuro(hl, m.tomorrow.budget), {
      sub: note(hl, m.tomorrow),
    })}
    ${statTile(t(hl, `${PREFIX}.week`), fmtEuro(hl, m.week.total), {
      sub: dateRange(hl, m.week.start, m.week.end),
    })}
  </div>`;

const comingDay = (hl: Hl, d: BudgetDay): TemplateResult =>
  html`<div class="day" role="listitem">
    <div class="min-w-0 flex-1">
      <div class="truncate text-[13px] text-ink">${dayLabel(hl, d.date)}</div>
      <div class="truncate text-[12px] text-muted">${note(hl, d)}</div>
    </div>
    <div class="text-[13px] tabular-nums text-ink">
      ${fmtEuro(hl, d.budget)}
    </div>
  </div>`;

function lastDay(hl: Hl, d: SpentDay): TemplateResult {
  const over = overBy(d.spent, d.budget) > 0;
  return html`<div class="day" role="listitem">
    <div class="min-w-0 flex-1 truncate text-[13px] text-ink">
      ${dayLabel(hl, d.date)}
    </div>
    <div
      class="${cx("text-[13px] tabular-nums", over ? "text-amber" : "text-ink")}"
    >
      ${t(hl, `${PREFIX}.spent_of`, {
        spent: fmtEuro(hl, d.spent),
        budget: fmtEuro(hl, d.budget),
      })}
      ${
        over
          ? html`<span class="sr-only">, ${t(hl, `${PREFIX}.over_day`)}</span>`
          : nothing
      }
    </div>
  </div>`;
}

/**
 * The per-day panel: a coming/last switch when there is a last week, one
 * line on how it was worked out, and a row per day.
 */
export function daysView(
  hl: Hl,
  m: DayBudget,
  picked: DayView,
  onPick: (v: DayView) => void,
): TemplateResult {
  const last = m.lastWeek;
  // Without a last week there is only the coming one, whatever was picked.
  const view: DayView = last ? picked : "coming";
  let line = "";
  let rows: TemplateResult[];
  if (view === "last" && last) {
    line = t(hl, `${PREFIX}.last_summary`, {
      spent: fmtEuro(hl, last.spent),
      budget: fmtEuro(hl, last.budget),
      count: last.daysOver,
    });
    rows = last.days.map((d) => lastDay(hl, d));
  } else {
    if (m.explanation)
      line = sensorText(
        hl,
        `${PREFIX}.explanation`,
        m.explanation.key,
        m.explanation.params,
      );
    rows = m.week.days.map((d) => comingDay(hl, d));
  }
  return html`${
      last
        ? segmented<DayView>({
            options: [
              { value: "coming", label: t(hl, `${PREFIX}.coming`) },
              { value: "last", label: t(hl, `${PREFIX}.last`) },
            ],
            value: view,
            onSelect: onPick,
            label: t(hl, `${PREFIX}.views`),
            panel: "days",
          })
        : nothing
    }
    <div
      id="days"
      class="grid gap-2"
      role=${last ? "tabpanel" : nothing}
      aria-labelledby=${last ? `days-${view}` : nothing}
    >
      ${line ? html`<p class="text-[12px] text-muted">${line}</p>` : nothing}
      <div class="days" role="list" aria-label=${t(hl, `${PREFIX}.${view}`)}>
        ${rows}
      </div>
    </div>`;
}

/** What the money tiles show. */
export interface MoneyFigures {
  notice: EssentialsNotice | null;
  /** The sum of the configured balance sensors; null hides its tile. */
  onAccounts: number | null;
  comingIn: number;
  fixedOpen: number;
}

/** The "only the essentials" notice and the three money tiles. */
export function moneyView(hl: Hl, f: MoneyFigures): TemplateResult {
  const P = `${PREFIX}.tiles`;
  const { notice } = f;
  return html`${
      notice
        ? html`<div
            class="flex items-start gap-3 rounded-[14px] border border-amberline bg-amberbg px-3.5 py-3"
            role="status"
          >
            <fib-icon
              class="mt-0.5 h-5 w-5 flex-none text-amber [--mdc-icon-size:20px]"
              icon="solar:clock-circle-bold-duotone"
              aria-hidden="true"
            ></fib-icon>
            <div class="text-[13px] leading-snug">
              <div class="font-semibold text-ink">
                ${t(hl, `${P}.essentials`, { date: dayLabel(hl, notice.date) })}
              </div>
              <div class="text-ambertx">
                ${t(hl, `${P}.income_in`, {
                  person: notice.person,
                  count: notice.days,
                })}
              </div>
            </div>
          </div>`
        : nothing
    }
    <div class="money">
      ${
        f.onAccounts != null
          ? statTile(t(hl, `${P}.on_accounts`), fmtEuro(hl, f.onAccounts), {
              size: "md",
            })
          : nothing
      }
      ${statTile(t(hl, `${P}.coming_in`), signedEuro(hl, f.comingIn), {
        size: "md",
        valueCls: f.comingIn > 0 ? "text-accent" : "text-ink",
      })}
      ${statTile(t(hl, `${P}.fixed_open`), signedEuro(hl, -f.fixedOpen), {
        size: "md",
        valueCls: f.fixedOpen > 0 ? "text-amber" : "text-ink",
      })}
    </div>`;
}
