/* ================================================================== *
 * fibbers-finance-month-table — every category month by month. In a wide
 * window a table with the usual month first and then the newest, which may
 * scroll sideways; on a phone one month at a time with arrows.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx } from "@shared/variants";

import type { SpendingLine, SpendingTableResult } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { usualArrow } from "../finance/figures";
import { euros, exactEuros } from "../finance/format";
import { againstText, againstTone } from "../finance/against";
import { categoryName } from "../finance/labels";
import { trendRows } from "../finance/pay-periods";
import {
  fullPeriodDates,
  periodDates,
  periodLabels,
  unpaidRent,
  whichPeriod,
} from "../finance/period-names";
import {
  chips,
  monthStepper,
  periodStepper,
  row,
  sectionNote,
  subLine,
  TONE,
  usualTone,
  type Chip,
} from "../finance/parts";
import { columnLabel, columnName, usualDifference } from "../finance/past-card";
import {
  categoriesIn,
  flagAt,
  monthIndex,
  readMonths,
  spendingRequest,
  type Basis,
  type CategoryMonth,
  type SpendingMonth,
} from "../finance/spending";
import { BridgeQuery } from "../finance/store";

export interface MonthTableConfig extends DialogBodyConfig {
  basis?: Basis;
  count?: number;
  /** The month to start on, a column's key. */
  month?: string;
  /** Set when the Past page shows pay periods: then so does this window. */
  period?: number;
}

/** Which columns the table shows. */
type Columns = "six" | "all" | "periods" | "months";

const SIX = 6;

const CELL =
  "whitespace-nowrap border-b border-line px-2.5 py-2.5 text-right tabular-nums";
const HEAD = cx(CELL, "font-medium text-ink2");
const NAME =
  "sticky left-0 whitespace-nowrap border-b border-line bg-sheet py-2.5 pr-3 text-left font-medium";

/** Categories × months, with the usual month. */
@customElement("fibbers-finance-month-table")
export class FibbersFinanceMonthTable extends DialogBody<MonthTableConfig> {
  @state() private _picked?: Columns;

  /** The month the arrows moved to. */
  @state() private _month?: string;

  // The width from which the window is a centred, wide one (core/body-sheet).
  private _wide = window.matchMedia("(min-width: 640px)");

  private _onWidth = (): void => this.requestUpdate();

  private _table = new BridgeQuery(this, () =>
    this.config
      ? ["spending_table", spendingRequest(this._basis, this.config.count)]
      : null,
  );

  connectedCallback(): void {
    super.connectedCallback();
    this._wide.addEventListener("change", this._onWidth);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._wide.removeEventListener("change", this._onWidth);
  }

  /** None: the window follows its query. */
  protected watched(): string[] {
    return [];
  }

  private get _ofPeriod(): boolean {
    return this.config?.period != null;
  }

  // On a phone there are no chips: it steps through what the page shows.
  private get _basis(): Basis {
    const columns = this._columns();
    if (this._ofPeriod)
      return columns === "months" && this._wide.matches ? "month" : "period";
    return columns === "periods" ? "period" : "month";
  }

  private _columns(): Columns {
    if (this._ofPeriod) return this._picked ?? "all";
    return this._picked ?? (this.config.basis === "period" ? "periods" : "all");
  }

  /** The table, or one month of it. */
  protected content(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const months = readMonths(table);
      if (!months.length) return this.empty(t(this.hass, "money.past.empty"));
      return this._wide.matches
        ? this._tableView(table, months)
        : this._monthView(table, months);
    });
  }

  // ---- one month ----------------------------------------------------------

  private _index(months: SpendingMonth[]): number {
    return monthIndex(months, this._month ?? this.config.month);
  }

  private _monthView(
    table: SpendingTableResult,
    months: SpendingMonth[],
  ): TemplateResult {
    const hl = this.hass;
    const i = this._index(months);
    const show = (m?: SpendingMonth): (() => void) | null =>
      m
        ? () => {
            this._month = m.key;
          }
        : null;
    const name = columnName(hl, table.basis, months[i]);
    const categories = categoriesIn(table, i);
    if (this._ofPeriod) return this._periodView(table, months, i, show);
    return html`${monthStepper(
      hl,
      name,
      show(months[i - 1]),
      show(months[i + 1]),
    )}
    ${
      categories.length
        ? html`<div>${categories.map((c) => this._category(c))}</div>`
        : sectionNote(t(hl, "money.categories.none"))
    }`;
  }

  /** One pay period, as on the page: what is left of usual, and the rent to come. */
  private _periodView(
    table: SpendingTableResult,
    months: SpendingMonth[],
    i: number,
    show: (m?: SpendingMonth) => (() => void) | null,
  ): TemplateResult {
    const hl = this.hass;
    const rows = trendRows(table, i, unpaidRent(hl));
    return html`${periodStepper(hl, {
      dates: periodDates(hl, table.basis, months[i], months),
      fullDates: fullPeriodDates(hl, table.basis, months[i]),
      which: whichPeriod(hl, table.basis, months, i),
      earlier: show(months[i - 1]),
      later: show(months[i + 1]),
    })}
    ${
      rows.length
        ? html`<div class="border-t border-line">
            ${rows.map((r) =>
              row(categoryName(hl, r.label), exactEuros(hl, r.value), {
                sub: r.against
                  ? html`<span class="${againstTone(r.against)}"
                      >${againstText(hl, r.against)}</span
                    >`
                  : "",
              }),
            )}
          </div>`
        : sectionNote(t(hl, "money.trend.none"))
    }`;
  }

  private _category(c: CategoryMonth): TemplateResult {
    const hl = this.hass;
    const difference = usualDifference(hl, { ...c, usual: c.average });
    const usual = c.flag ? t(hl, "money.diff.usual") : "";
    return row(categoryName(hl, c.label), exactEuros(hl, c.value), {
      sub: subLine(difference || usual, usualTone(c.flag)),
    });
  }

  /** The month's total and what was saved. */
  protected footer(): TemplateResult | null {
    const { value } = this._table;
    if (!value?.columns.length || this._wide.matches) return null;
    const hl = this.hass;
    const months = readMonths(value);
    const { spent, saved } = months[this._index(months)];
    return html`<div class="flex items-baseline justify-between gap-3">
        <span class="text-[16px] font-semibold text-ink"
          >${t(hl, "money.table.total")}</span
        >
        <span class="text-[22px] font-bold tabular-nums text-ink"
          >${exactEuros(hl, spent)}</span
        >
      </div>
      <div class="flex items-baseline justify-between gap-3 text-[15px]">
        <span class="text-ink2">${t(hl, "money.table.saved")}</span>
        <span
          class="${cx(
            "font-semibold tabular-nums",
            TONE[saved < 0 ? "over" : "savings"].text,
          )}"
          >${exactEuros(hl, saved)}</span
        >
      </div>`;
  }

  // ---- the table ----------------------------------------------------------

  private _choices(): Chip<Columns>[] {
    const hl = this.hass;
    const count = this.config.count ?? 13;
    if (this._ofPeriod) {
      const all: Chip<Columns>[] = [
        { value: "six", label: t(hl, "money.table.six_period") },
        { value: "all", label: t(hl, "money.table.all_period", { count }) },
        { value: "months", label: t(hl, "money.table.months") },
      ];
      return count > SIX ? all : all.slice(1);
    }
    const choices: Chip<Columns>[] = [
      { value: "six", label: t(hl, "money.table.six") },
      { value: "all", label: t(hl, "money.table.all", { count }) },
      { value: "periods", label: t(hl, "money.table.periods") },
    ];
    return count > SIX ? choices : choices.slice(1);
  }

  private _tableView(
    table: SpendingTableResult,
    months: SpendingMonth[],
  ): TemplateResult {
    const hl = this.hass;
    // Newest first; the six are part of the whole, so usual stays the same.
    const byPeriod = this._ofPeriod && table.basis === "period";
    const names = byPeriod ? periodLabels(hl, months) : [];
    const shown = months
      .map((m, i) => ({
        i,
        label: names[i] ?? columnLabel(hl, table.basis, m),
        picked: byPeriod && m.key === this.config.month,
      }))
      .slice(this._columns() === "six" ? -SIX : 0)
      .reverse();
    const columns = shown.map((m) => m.i);
    return html`${chips(
        this._choices(),
        this._columns(),
        (picked) => {
          this._picked = picked;
        },
        t(hl, `money.table.choice${this._ofPeriod ? "_period" : ""}`),
      )}
      <div
        class="fib-scroll overflow-x-auto"
        tabindex="0"
        role="region"
        aria-label=${t(hl, `money.table.caption${byPeriod ? "_period" : ""}`)}
      >
        <table
          class="w-full border-separate border-spacing-0 text-[14px] text-ink"
        >
          <thead>
            <tr>
              <th scope="col" class="${NAME}">
                ${t(hl, "money.table.category")}
              </th>
              <th scope="col" class="${HEAD}">${t(hl, "money.table.usual")}</th>
              ${shown.map(
                (m) =>
                  html`<th
                    scope="col"
                    class="${m.picked ? cx(CELL, "font-bold text-ink") : HEAD}"
                  >
                    ${m.label}
                  </th>`,
              )}
            </tr>
          </thead>
          <tbody>
            ${this._sorted(table).map((r) =>
              this._line(categoryName(hl, r.label), r, columns),
            )}
            ${this._line(t(hl, "money.table.total"), table.total, columns, {
              cls: "font-bold",
            })}
            ${this._line(t(hl, "money.table.saved"), table.savings, columns, {
              saving: true,
            })}
          </tbody>
        </table>
      </div>
      <p class="m-0 text-[14px] leading-normal text-ink2">
        ${t(hl, "money.strip.note")}
      </p>`;
  }

  // From Past the largest usual amount first, without what is never used.
  private _sorted(table: SpendingTableResult): SpendingTableResult["rows"] {
    if (!this._ofPeriod) return table.rows;
    return table.rows
      .filter((r) => r.average || r.values.some(Boolean))
      .sort((a, b) => (b.average ?? 0) - (a.average ?? 0));
  }

  private _line(
    label: string,
    line: SpendingLine,
    columns: number[],
    { cls = "", saving = false } = {},
  ): TemplateResult {
    const hl = this.hass;
    return html`<tr class="${cls}">
      <th scope="row" class="${NAME}">${label}</th>
      <td class="${cx(CELL, "text-ink2")}">${euros(hl, line.average ?? 0)}</td>
      ${columns.map((i) => {
        const flag = flagAt(line, i);
        const value = line.values[i] ?? 0;
        // From Past savings are blue, or red when they were taken from.
        if (saving && this._ofPeriod)
          return html`<td
            class="${cx(CELL, value < 0 ? "text-red" : "text-blueink")}"
          >
            ${euros(hl, value)}
          </td>`;
        return html`<td class="${cx(CELL, TONE[usualTone(flag, saving)].text)}">
          ${`${usualArrow(flag)}${euros(hl, value)}`}
        </td>`;
      })}
    </tr>`;
  }
}
