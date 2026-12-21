/* ================================================================== *
 * fibbers-week-budget — the week from tomorrow at a glance, from
 * fibbers-bridge's `sensor.household_day_budget`: the week total, seven
 * day columns (amber on a €0 or tight day), the bridge's explanation line
 * and last week's spend against its budget. With `tabs: true` a toggle
 * switches the columns to last week, spend per day against the budget.
 * Reads the same model as fibbers-day-budget (day-budget-model.ts).
 * ================================================================== */
import { css, html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { langOf, t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx } from "@shared/variants";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import { dayLabel, parseDay, shortDate } from "./bank-format";
import { bankNotice } from "./bank-views";
import {
  isTight,
  overBy,
  readDayBudget,
  type DayBudget,
  type SpentDay,
} from "./day-budget-model";
import { fmtEuro } from "./model";
import { heading, MoneyCard } from "./money-card";
import { SensorCard, type SensorCardConfig } from "./sensor-card";
import { sensorText } from "./sensor-text";

type Hl = HomeAssistant | undefined;
type View = "coming" | "last";

export interface WeekBudgetConfig extends SensorCardConfig {
  /** A "This week / Last week" toggle (default false). */
  tabs?: boolean;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "tabs", selector: { boolean: {} } },
];

const PREFIX = "money.week_budget";
const DAY = "money.day_budget";

// "ma", "di" … under a column.
const weekday = (hl: Hl, iso: string): string =>
  parseDay(iso)
    .toLocaleDateString(langOf(hl), { weekday: "short" })
    .replace(/\./g, "");

// "22 dec – 28 dec".
const range = (hl: Hl, start: string, end: string): string =>
  `${shortDate(hl, start)} – ${shortDate(hl, end)}`;

/** One column: an amount above, the weekday below. */
const column = (
  amount: string,
  day: string,
  label: string,
  warn: boolean,
): TemplateResult =>
  html`<li
    class="${cx(
      "flex min-h-11 min-w-0 flex-col items-center justify-between gap-1 rounded-[10px] px-0.5 py-2",
      warn ? "bg-amberbg" : "bg-card2",
    )}"
    aria-label=${label}
  >
    <span
      class="${cx(
        "max-w-full truncate text-[12px] font-semibold tabular-nums",
        warn ? "text-amber" : "text-ink",
      )}"
      aria-hidden="true"
      >${amount}</span
    >
    <span
      class="${cx("text-[11px]", warn ? "text-ambertx" : "text-muted")}"
      aria-hidden="true"
      >${day}</span
    >
  </li>`;

/** The week from tomorrow as a total, seven columns and an explanation. */
@customElement("fibbers-week-budget")
export class FibbersWeekBudget extends SensorCard<WeekBudgetConfig> {
  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly defaultIcon = "solar:calendar-bold-duotone";

  protected readonly titleKey = `${PREFIX}.title`;

  @state() private _view: View = "coming";

  static getStubConfig(): WeekBudgetConfig {
    return { type: "custom:fibbers-week-budget", tabs: false };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  static styles = [
    ...MoneyCard.styles,
    css`
      .cols {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 4px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      @container (min-width: 420px) {
        .cols {
          gap: 6px;
        }
      }
    `,
  ];

  private _coming(m: DayBudget): TemplateResult {
    const hl = this.hass;
    return html`<ol class="cols" aria-label=${t(hl, `${DAY}.coming`)}>
      ${m.week.days.map((d) => {
        const note = sensorText(hl, `${DAY}.note`, d.note.key, d.note.params);
        return column(
          fmtEuro(hl, d.budget),
          weekday(hl, d.date),
          `${dayLabel(hl, d.date)}: ${fmtEuro(hl, d.budget)}, ${note}`,
          isTight(d),
        );
      })}
    </ol>`;
  }

  private _last(days: SpentDay[]): TemplateResult {
    const hl = this.hass;
    return html`<ol class="cols" aria-label=${t(hl, `${DAY}.last`)}>
      ${days.map((d) => {
        const over = overBy(d.spent, d.budget) > 0;
        const of = t(hl, `${DAY}.spent_of`, {
          spent: fmtEuro(hl, d.spent),
          budget: fmtEuro(hl, d.budget),
        });
        return column(
          fmtEuro(hl, d.spent),
          weekday(hl, d.date),
          `${dayLabel(hl, d.date)}: ${of}${over ? `, ${t(hl, `${DAY}.over_day`)}` : ""}`,
          over,
        );
      })}
    </ol>`;
  }

  /** The bridge's explanation of the coming week, as one line. */
  private _explanation(m: DayBudget): TemplateResult | typeof nothing {
    if (!m.explanation) return nothing;
    const { key, params } = m.explanation;
    return html`<p class="m-0 text-[12px] leading-snug text-ink2">
      ${sensorText(this.hass, `${DAY}.explanation`, key, params)}
    </p>`;
  }

  /** The total, the columns, the explanation and last week's line. */
  protected content(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const m = readDayBudget(st.attributes);
    const head = heading(
      this.config.icon || this.defaultIcon,
      this.cardTitle(),
    );
    if (!m) return html`${head} ${bankNotice(t(hl, "common.not_available"))}`;
    const last = m.lastWeek;
    const tabs = !!this.config.tabs && !!last;
    const view: View = tabs ? this._view : "coming";
    const big =
      view === "last" && last
        ? { amount: last.spent, start: last.start, end: last.end }
        : { amount: m.week.total, start: m.week.start, end: m.week.end };
    const days =
      view === "last" && last ? this._last(last.days) : this._coming(m);
    return html`${head}
      ${
        tabs
          ? segmented<View>({
              options: [
                { value: "coming", label: t(hl, `${PREFIX}.this_week`) },
                { value: "last", label: t(hl, `${PREFIX}.last_week`) },
              ],
              value: view,
              onSelect: (v) => {
                this._view = v;
              },
              label: t(hl, `${DAY}.views`),
              panel: "week",
            })
          : nothing
      }
      <div
        id="week"
        class="grid gap-3"
        role=${tabs ? "tabpanel" : nothing}
        aria-labelledby=${tabs ? `week-${view}` : nothing}
      >
        <div class="flex flex-wrap items-baseline justify-between gap-x-3">
          <span
            class="text-[30px] font-semibold leading-none tabular-nums text-ink"
            >${fmtEuro(hl, big.amount)}</span
          >
          <span class="text-[13px] tabular-nums text-muted"
            >${range(hl, big.start, big.end)}</span
          >
        </div>
        ${days} ${view === "coming" ? this._explanation(m) : nothing}
      </div>
      ${
        last
          ? html`<div
              class="${cx(
                "border-t border-line pt-3 text-[12px] tabular-nums",
                last.spent > last.budget ? "text-amber" : "text-ink2",
              )}"
            >
              ${t(hl, `${PREFIX}.footer`, {
                spent: fmtEuro(hl, last.spent),
                budget: fmtEuro(hl, last.budget),
              })}
            </div>`
          : nothing
      }`;
  }
}
