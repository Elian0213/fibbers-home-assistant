/* ================================================================== *
 * fibbers-category-trend — where the money of the pay period shown went:
 * a row per category, the largest first, with how it compares with usual
 * and what it took in six pay periods. A row opens its window; the buttons
 * show every pay period in a table and the period's payments.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import { openFinanceDialog } from "./finance/dialog-body";
import { date, euros, exactEuros } from "./finance/format";
import { icon } from "./finance/icons";
import { categoryName, midSentence } from "./finance/labels";
import { actionButton, bigHeading, sectionNote } from "./finance/parts";
import type { PastCardConfig, PastView } from "./finance/past-card";
import { trendRows, type Against, type TrendRow } from "./finance/pay-periods";
import { PeriodCard } from "./finance/period-card";
import type { SpendingMonth } from "./finance/spending";

// The largest few; a button shows the rest in place.
const SHOWN = 8;

/** "€57 left of €428", "€45 more" or "as usual"; empty without a usual amount. */
export function againstText(hl: unknown, against: Against | null): string {
  if (!against) return "";
  if (against.is === "usual") return t(hl, "money.diff.short_usual");
  const amount = euros(hl, against.amount);
  if (against.is === "left")
    return t(hl, "money.trend.left", {
      amount,
      usual: euros(hl, against.usual),
    });
  if (against.is === "due")
    return t(hl, "money.spend.saving", {
      amount,
      date: date(hl, against.date),
    });
  return t(hl, `money.trend.${against.is}`, { amount });
}

/** Red for more than usual, green for less. */
export function againstTone(against: Against | null): string {
  if (against?.is === "over" || against?.is === "more") return "text-red";
  return against?.is === "less" ? "text-accent" : "text-ink2";
}

/** The categories of one pay period, each with its last six. */
@customElement("fibbers-category-trend")
export class FibbersCategoryTrend extends PeriodCard {
  protected readonly grid = { rows: 10 };

  /** Every category, not only the largest. */
  @state() private _all = false;

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-category-trend" };
  }

  /** The categories and the two ways on. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    const rows = trendRows(table, index, this.unpaid());
    const shown = this._all ? rows : rows.slice(0, SHOWN);
    const month = this.basis() === "month";
    return html`${bigHeading(
        t(hl, "money.categories.title"),
        month ? "" : t(hl, "money.trend.six"),
      )}
      ${
        shown.length
          ? html`<ul
              class="m-0 grid list-none grid-cols-1 p-0 @[900px]:grid-flow-col @[900px]:grid-cols-2 @[900px]:grid-rows-[repeat(var(--rows),auto)] @[900px]:gap-x-14"
              style="--rows: ${Math.ceil(shown.length / 2)}"
            >
              ${shown.map((row) => this._row(row, m, months))}
            </ul>`
          : sectionNote(t(hl, "money.trend.none"))
      }
      <div class="flex flex-wrap gap-2">
        ${
          rows.length > SHOWN
            ? actionButton(
                this._all
                  ? t(hl, "money.categories.fewer")
                  : t(hl, "money.categories.all", { count: rows.length }),
                () => {
                  this._all = !this._all;
                },
                "min-h-12! basis-full",
              )
            : ""
        }
        ${actionButton(
          t(hl, month ? "money.categories.table" : "money.trend.table"),
          () => this._openTable(m),
          "min-h-12! flex-1 px-2",
        )}
        ${actionButton(
          t(hl, "money.categories.payments"),
          () =>
            this.openPayments(t(hl, "money.categories.payments"), m, months),
          "min-h-12! flex-1 px-2",
        )}
      </div>`;
  }

  private _openTable(m: SpendingMonth): void {
    const month = this.basis() === "month";
    openFinanceDialog(this, "month-table", {
      title: t(this.hass, `money.table.${month ? "title" : "title_period"}`),
      wide: true,
      params: { basis: this.basis(), count: this.config.count, month: m.key },
    });
  }

  private _open(
    row: TrendRow,
    m: SpendingMonth,
    months: SpendingMonth[],
  ): void {
    const hl = this.hass;
    const which =
      this.whichPeriod(months, months.indexOf(m), true) ||
      this.datesOf(m, months);
    openFinanceDialog(this, "category", {
      title: t(hl, "money.category.title", {
        amount: exactEuros(hl, row.value),
        category: midSentence(categoryName(hl, row.label)),
      }),
      subtitle: [which, againstText(hl, row.against)]
        .filter(Boolean)
        .join(", "),
      params: { ...this.monthParams(m), category: row.key },
    });
  }

  private _row(
    row: TrendRow,
    m: SpendingMonth,
    months: SpendingMonth[],
  ): TemplateResult {
    const hl = this.hass;
    const says = againstText(hl, row.against);
    const top = Math.max(1, ...row.bars);
    return html`<li class="border-t border-line">
      <button
        type="button"
        class="${cx(
          "grid min-h-[70px] w-full grid-cols-[36px_minmax(0,1fr)_40px_minmax(52px,auto)] items-center gap-2 border-0 bg-transparent p-0 text-left text-ink",
          "@[370px]:grid-cols-[44px_minmax(0,1fr)_69px_minmax(58px,auto)] @[370px]:gap-3",
          "@[900px]:min-h-[72px] @[900px]:grid-cols-[44px_minmax(0,1fr)_172px_minmax(80px,auto)_18px] @[900px]:gap-4",
          pressable({ hover: "bright" }),
        )}"
        @click=${() => this._open(row, m, months)}
      >
        <span
          class="flex size-9 items-center justify-center rounded-[14px] bg-card2 text-ink2 @[370px]:size-11"
        >
          <fib-icon
            class="size-[22px] [--mdc-icon-size:22px]"
            icon=${row.icon}
          ></fib-icon>
        </span>
        <span class="min-w-0">
          <span
            class="block text-[15px] font-semibold leading-5 [overflow-wrap:anywhere] @[370px]:text-[16px]"
            >${categoryName(hl, row.label)}</span
          >
          ${
            says
              ? html`<span
                  class="${cx(
                    "block text-[13px] leading-[18px] @[370px]:text-[14px]",
                    againstTone(row.against),
                  )}"
                  >${says}</span
                >`
              : ""
          }
        </span>
        <span
          class="flex h-9 items-end gap-0.5 @[370px]:gap-[3px] @[900px]:h-11 @[900px]:gap-2"
          aria-hidden="true"
          >${row.bars.map(
            (value, i) =>
              html`<span
                class="${cx(
                  "block min-h-[2px] w-[5px] rounded-[3px] @[370px]:w-[9px] @[900px]:w-[22px]",
                  this._fill(row, i),
                )}"
                style="height: ${(100 * Math.max(0, value)) / top}%"
              ></span>`,
          )}</span
        >
        <span
          class="whitespace-nowrap text-right text-[16px] font-bold tabular-nums @[370px]:text-[18px] @[900px]:text-[20px]"
          >${euros(hl, row.value)}</span
        >
        <span class="hidden text-ink2 @[900px]:block">${icon("open")}</span>
      </button>
    </li>`;
  }

  private _fill(row: TrendRow, i: number): string {
    if (i !== row.shown) return "bg-muted opacity-60";
    return row.over ? "bg-red" : "bg-ink";
  }
}
