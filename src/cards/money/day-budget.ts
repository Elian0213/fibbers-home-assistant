/* ================================================================== *
 * fibbers-day-budget — what the household can spend, from fibbers-bridge's
 * `sensor.household_day_budget`: the one big number left today (with what
 * was spent and how far over, only when over), tomorrow's budget and the
 * week from tomorrow, and a per-day view of the coming week or the last one.
 *
 * On a phone the per-day view opens under a "View per day" button; once the
 * card is wide the three figures sit side by side and the days are always
 * shown as seven columns.
 * ================================================================== */
import { css, html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";
import { cx, pressable } from "@shared/variants";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardEditor,
} from "@/types/home-assistant";
import "@shared/icon";

import { dayLabel, shortDate } from "./bank-format";
import {
  overBy,
  readDayBudget,
  type BudgetDay,
  type DayBudget,
  type SpentDay,
} from "./day-budget-model";
import { bankNotice } from "./bank-views";
import { fmtEuro } from "./model";
import { MoneyCard } from "./money-card";
import { SensorCard, type SensorCardConfig } from "./sensor-card";
import { sensorText } from "./sensor-text";

type Hl = HomeAssistant | undefined;
type View = "coming" | "last";

const SCHEMA = [
  {
    name: "entity",
    selector: { entity: { domain: "sensor" } },
  },
];

const PREFIX = "money.day_budget";

// "21 dec – 27 dec".
const range = (hl: Hl, start: string, end: string): string =>
  `${shortDate(hl, start)} – ${shortDate(hl, end)}`;

const note = (hl: Hl, d: BudgetDay): string =>
  sensorText(hl, `${PREFIX}.note`, d.note.key, d.note.params);

/** A small figure with a label and a muted line under it. */
const tile = (label: string, value: string, sub: string): TemplateResult =>
  html`<div class="grid content-start gap-1 rounded-[12px] bg-card2 p-3">
    <div class="text-[12px] text-ink2">${label}</div>
    <div class="text-[20px] font-semibold leading-tight tabular-nums text-ink">
      ${value}
    </div>
    <div class="truncate text-[12px] text-muted">${sub}</div>
  </div>`;

/** Left to spend today, from fibbers-bridge's household day budget. */
@customElement("fibbers-day-budget")
export class FibbersDayBudget extends SensorCard {
  protected readonly defaultEntity = "sensor.household_day_budget";

  protected readonly defaultIcon = "solar:wallet-money-bold-duotone";

  protected readonly titleKey = `${PREFIX}.title`;

  /** Whether the per-day view is open (phone only; wide cards always show it). */
  @state() private _open = false;

  @state() private _view: View = "coming";

  static getStubConfig(): SensorCardConfig {
    return { type: "custom:fibbers-day-budget" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  static styles = [
    ...MoneyCard.styles,
    css`
      .figures {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 8px;
      }
      .hero {
        grid-column: 1 / -1;
      }
      .panel.closed {
        display: none;
      }
      .days {
        display: grid;
      }
      .day {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 44px;
        padding: 8px 0;
      }
      .day + .day {
        border-top: 1px solid var(--color-line);
      }
      @container (min-width: 600px) {
        .figures {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .hero {
          grid-column: auto;
          border-radius: 12px;
          background: var(--color-card2);
          padding: 12px;
        }
        .toggle {
          display: none;
        }
        .panel.closed {
          display: grid;
        }
        .days {
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 6px;
        }
        .day {
          flex-direction: column;
          align-items: stretch;
          gap: 2px;
          padding: 10px;
          border-radius: 12px;
          background: var(--color-card2);
        }
        .day + .day {
          border-top: 0;
        }
      }
    `,
  ];

  private _hero(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const over = overBy(m.today.spent, m.today.budget);
    return html`<div class="hero grid content-start gap-1">
      <div class="text-[13px] text-ink2">${t(hl, `${PREFIX}.today`)}</div>
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          class="text-[34px] font-semibold leading-none tabular-nums text-ink"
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

  private _comingDay(d: BudgetDay): TemplateResult {
    const hl = this.hass;
    return html`<div class="day" role="listitem">
      <div class="min-w-0 flex-1">
        <div class="truncate text-[13px] text-ink">${dayLabel(hl, d.date)}</div>
        <div class="truncate text-[12px] text-muted">${note(hl, d)}</div>
      </div>
      <div class="text-[13px] tabular-nums text-ink">
        ${fmtEuro(hl, d.budget)}
      </div>
    </div>`;
  }

  private _lastDay(d: SpentDay): TemplateResult {
    const hl = this.hass;
    const over = d.spent > d.budget;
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
            ? html`<span class="sr-only"
                >, ${t(hl, `${PREFIX}.over_day`)}</span
              >`
            : nothing
        }
      </div>
    </div>`;
  }

  private _days(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const last = this._view === "last" ? m.lastWeek : null;
    let line: unknown = nothing;
    let rows: TemplateResult[];
    if (last) {
      line = t(hl, `${PREFIX}.last_summary`, {
        spent: fmtEuro(hl, last.spent),
        budget: fmtEuro(hl, last.budget),
        count: last.daysOver,
      });
      rows = last.days.map((d) => this._lastDay(d));
    } else {
      if (m.explanation)
        line = sensorText(
          hl,
          `${PREFIX}.explanation`,
          m.explanation.key,
          m.explanation.params,
        );
      rows = m.week.days.map((d) => this._comingDay(d));
    }
    const label = t(hl, `${PREFIX}.${this._view}`);
    return html`${
        m.lastWeek
          ? segmented<View>({
              options: [
                { value: "coming", label: t(hl, `${PREFIX}.coming`) },
                { value: "last", label: t(hl, `${PREFIX}.last`) },
              ],
              value: this._view,
              onSelect: (v) => {
                this._view = v;
              },
              label: t(hl, `${PREFIX}.views`),
              panel: "days",
            })
          : nothing
      }
      <div
        id="days"
        class="grid gap-2"
        role=${m.lastWeek ? "tabpanel" : nothing}
        aria-labelledby=${m.lastWeek ? `days-${this._view}` : nothing}
      >
        ${
          line !== nothing
            ? html`<p class="text-[12px] text-muted">${line}</p>`
            : nothing
        }
        <div class="days" role="list" aria-label=${label}>${rows}</div>
      </div>`;
  }

  /** Today, tomorrow and the week, then the per-day view. */
  protected content(st: HassEntity): TemplateResult {
    const hl = this.hass;
    const m = readDayBudget(st.attributes);
    if (!m) return bankNotice(t(hl, "common.not_available"));
    return html`<div class="figures">
        ${this._hero(m)}
        ${tile(t(hl, `${PREFIX}.tomorrow`), fmtEuro(hl, m.tomorrow.budget), note(hl, m.tomorrow))}
        ${tile(
          t(hl, `${PREFIX}.week`),
          fmtEuro(hl, m.week.total),
          range(hl, m.week.start, m.week.end),
        )}
      </div>
      <button
        type="button"
        class="${cx(
          "toggle flex min-h-11 items-center gap-1.5 justify-self-start rounded-[8px] border-0",
          "bg-transparent px-1 text-[13px] font-medium text-blueink",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent",
          pressable({ hover: "none" }),
        )}"
        aria-expanded=${this._open ? "true" : "false"}
        aria-controls="per-day"
        @click=${() => {
          this._open = !this._open;
        }}
      >
        ${t(hl, `${PREFIX}.per_day`)}
        <fib-icon
          class="${cx(
            "h-4 w-4 transition-transform [--mdc-icon-size:16px]",
            this._open ? "rotate-180" : "",
          )}"
          icon="solar:alt-arrow-down-bold-duotone"
          aria-hidden="true"
        ></fib-icon>
      </button>
      <div
        id="per-day"
        class="${cx("panel grid gap-2.5", this._open ? "" : "closed")}"
      >
        ${this._days(m)}
      </div>`;
  }
}
