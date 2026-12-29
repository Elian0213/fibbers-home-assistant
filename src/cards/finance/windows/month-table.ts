/* Every category month by month. In a wide window a table with the usual month first and
 * then the newest, which may scroll sideways; on a phone one month at a time with
 * arrows. */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { bar } from "@/foundation/bars";
import { mark } from "@/foundation/mark";
import { cx } from "@/foundation/variants";

import type { SpendingLine, SpendingTableResult } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../lib/dialog-body";
import { usualArrow } from "../lib/figures";
import { euros, exactEuros } from "../lib/format";
import { againstText, againstTone } from "../lib/against";
import { categoryName } from "../lib/labels";
import { trendRows, type TrendRow } from "../lib/pay-periods";
import {
  fullPeriodDates,
  periodDates,
  periodLabels,
  unpaidRent,
  whichPeriod,
} from "../lib/period-names";
import {
  lead,
  monthStepper,
  periodStepper,
  row,
  sectionNote,
  TONE,
  usualTone,
} from "../lib/parts";
import { columnLabel, columnName } from "../lib/past-card";
import { spentSays } from "../lib/sentences";
import {
  flagAt,
  monthIndex,
  readMonths,
  spendingRequest,
  type Basis,
  type SpendingMonth,
} from "../lib/spending";
import { BridgeQuery } from "../lib/store";
import { tabs, type Tab } from "../lib/tabs";

interface MonthTableConfig extends DialogBodyConfig {
  basis?: Basis;
  count?: number;
  /** The month to start on, a column's key. */
  month?: string;
  /** Set when the Past page shows pay periods: then so does this window. */
  period?: number;
}

type Columns = "six" | "all" | "periods" | "months";

const SIX = 6;

const CELL =
  "whitespace-nowrap border-b border-line px-2.5 py-2.5 text-right tabular-nums";
const HEAD = cx(CELL, "font-medium text-muted");
const NAME =
  "sticky left-0 whitespace-nowrap border-b border-line bg-card py-2.5 pr-3 text-left font-medium";

@registerElement("fibbers-finance-month-table")
export class FibbersFinanceMonthTable extends DialogBody<MonthTableConfig> {
  @state() private _picked?: Columns;

  /** The month the arrows moved to. */
  @state() private _month?: string;

  // The width from which the window is a centred, wide one (foundation/window).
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

  protected watched(): string[] {
    return [];
  }

  private get _ofPeriod(): boolean {
    return this.config?.period != null;
  }

  // On a phone there is no choice: it steps through what the page shows.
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

  /** One month or pay period: what it cost, and each category next to usual. */
  private _monthView(
    table: SpendingTableResult,
    months: SpendingMonth[],
  ): TemplateResult {
    const hl = this.hass;
    const i = this._index(months);
    const m = months[i];
    const show = (to?: SpendingMonth): (() => void) | null =>
      to
        ? () => {
            this._month = to.key;
          }
        : null;
    const rows = trendRows(table, i, this._ofPeriod ? unpaidRent(hl) : []);
    const over = rows.flatMap(({ over: is, against, label }) =>
      is && against && "amount" in against
        ? [{ label: categoryName(hl, label), amount: against.amount }]
        : [],
    );
    const [earlier, later] = [show(months[i - 1]), show(months[i + 1])];
    return html`${
        this._ofPeriod
          ? periodStepper(hl, {
              dates: periodDates(hl, table.basis, m, months),
              fullDates: fullPeriodDates(hl, table.basis, m),
              which: whichPeriod(hl, table.basis, months, i),
              earlier,
              later,
            })
          : monthStepper(hl, columnName(hl, table.basis, m), earlier, later)
      }
      ${lead(spentSays(hl, m.spent, over, m.partial))}
      ${
        rows.length
          ? html`<div>${rows.map((r) => this._category(r))}</div>`
          : sectionNote(
              t(
                hl,
                this._ofPeriod ? "money.trend.none" : "money.categories.none",
              ),
            )
      }
      <div class="rounded-box bg-card2 px-3">
        ${row(t(hl, "money.table.saved"), euros(hl, m.saved), {
          lead: mark({ glyph: "saved", tone: "saved" }),
          sub: t(hl, "money.table.not_spent"),
          tone: m.saved < 0 ? "text-orange" : undefined,
        })}
      </div>`;
  }

  /** The bar is full at usual, or at what it took when that is more. */
  private _category({ label, icon, value, against }: TrendRow): TemplateResult {
    const hl = this.hass;
    const over =
      against?.is === "over" || against?.is === "more" ? against.amount : 0;
    const usual = against?.is === "left" ? against.usual : value;
    const full = Math.max(value, usual, 1);
    return row(categoryName(hl, label), exactEuros(hl, value), {
      lead: mark({ icon, tone: "moved" }),
      below: html`<span class="my-1.5 block"
          >${bar(Math.max(0, value - over) / full, "bar", { over: over / full })}</span
        >
        ${
          against
            ? html`<span class="block text-small ${againstTone(against)}"
                >${againstText(hl, against)}</span
              >`
            : ""
        }`,
    });
  }

  // ---- the table ----------------------------------------------------------

  private _choices(): Tab<Columns>[] {
    const hl = this.hass;
    const count = this.config.count ?? 13;
    if (this._ofPeriod) {
      const all: Tab<Columns>[] = [
        { value: "six", label: t(hl, "money.table.six_period") },
        { value: "all", label: t(hl, "money.table.all_period", { count }) },
        { value: "months", label: t(hl, "money.table.months") },
      ];
      return count > SIX ? all : all.slice(1);
    }
    const choices: Tab<Columns>[] = [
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
    return html`${tabs(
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
          class="w-full border-separate border-spacing-0 text-small text-ink"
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
      <p class="m-0 text-small leading-normal text-muted">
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
      <td class="${cx(CELL, "text-muted")}">${euros(hl, line.average ?? 0)}</td>
      ${columns.map((i) => {
        const flag = flagAt(line, i);
        const value = line.values[i] ?? 0;
        // From Past savings are white, or orange when they were taken from.
        if (saving && this._ofPeriod)
          return html`<td
            class="${cx(CELL, value < 0 ? "text-orange" : "text-ink")}"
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
