/* ================================================================== *
 * bank-breakdown-views — the presentational fragments of fibbers-bank-breakdown:
 * the list (optionally with thin bars), the one-dimension table, the pivot
 * table (e.g. months × categories) and the comparison line. Pure functions of
 * their inputs; the element owns the queries and the category sheet.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import type {
  BankDimension,
  BankQueryResult,
  BankQueryRow,
  BankRange,
} from "./bank-api";
import {
  cellOf,
  isUncategorised,
  pivot,
  shopOf,
  splitVerdict,
  type BreakdownConfig,
  type Comparison,
} from "./bank-breakdown-query";
import { dayLabel, maskAccount, monthLabel, shortDate } from "./bank-format";
import { amountCls, fmtAmount, scrollRegion } from "./bank-views";
import { fmtEuro } from "./model";
import { catName } from "./money-card";

type Hl = HomeAssistant | undefined;

/** What the list and table views draw from. */
export interface BreakdownData {
  cfg: BreakdownConfig;
  dims: BankDimension[];
  result: BankQueryResult;
  /** Per category, its share in the finished periods (compare: split). */
  shares?: Record<string, number>;
  /** Opens the category sheet for a payee (category_action). */
  onCategory?: (shop: string) => void;
}

/** A grouped key as people read it: "zo 20 dec", "dec 2026", "Boodschappen", … */
function keyLabel(hl: Hl, dim: BankDimension, value = ""): string {
  if (!value) return t(hl, "finance.unknown_shop");
  switch (dim) {
    case "day":
      return dayLabel(hl, value);
    case "week":
      return t(hl, "finance.breakdown.week_of", {
        date: shortDate(hl, value),
      });
    case "month":
      return monthLabel(hl, value);
    case "period":
      return t(hl, "finance.breakdown.period_from", {
        date: shortDate(hl, value),
      });
    case "category":
      return catName(hl, value);
    case "account":
      return maskAccount(value);
    case "kind":
      return t(hl, `finance.breakdown.kind.${value}`);
    default:
      return value;
  }
}

const rowLabel = (hl: Hl, row: BankQueryRow, dims: BankDimension[]): string =>
  dims.map((d) => keyLabel(hl, d, row.key[d])).join(" · ");

// "5 keer", plus "boven verdeling · gem. 23%" in split mode.
function rowSub(hl: Hl, row: BankQueryRow, d: BreakdownData): string {
  const parts = [t(hl, "finance.breakdown.times", { count: row.count })];
  const cat = row.key.category;
  const share = cat != null ? d.shares?.[cat] : undefined;
  if (share != null) {
    const verdict = splitVerdict(row.total, d.result.total, share);
    parts.push(
      t(hl, `finance.breakdown.split.${verdict}`, {
        pct: Math.round(share * 100),
      }),
    );
  }
  return parts.join(" · ");
}

function categoryButton(hl: Hl, row: BankQueryRow, d: BreakdownData) {
  const shop = shopOf(row);
  if (!d.cfg.category_action || !d.onCategory || !shop) return nothing;
  if (!isUncategorised(row, d.cfg)) return nothing;
  const open = d.onCategory;
  return html`<button
    type="button"
    class="${cx(
      "h-11 flex-none rounded-[10px] border border-line px-3 text-[12px] font-medium text-ink2",
      pressable(),
    )}"
    aria-label=${t(hl, "finance.breakdown.category_for", { shop })}
    @click=${() => open(shop)}
  >
    ${t(hl, "finance.breakdown.category_button")}
  </button>`;
}

const bar = (frac: number): TemplateResult =>
  html`<div
    class="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-track"
    aria-hidden="true"
  >
    <div
      class="h-full rounded-full bg-accent"
      style="width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%"
    ></div>
  </div>`;

const totalRow = (hl: Hl, result: BankQueryResult): TemplateResult =>
  html`<div
    class="flex min-h-11 items-center gap-3 border-t border-line py-2 text-[13px] font-semibold text-ink"
  >
    <span class="flex-1">${t(hl, "finance.breakdown.total")}</span>
    <span class="text-[11px] font-normal text-muted"
      >${t(hl, "finance.breakdown.times", { count: result.count })}</span
    >
    <span class="${cx("tabular-nums", amountCls(result.total))}"
      >${fmtAmount(hl, result.total)}</span
    >
  </div>`;

/** Rows with a muted count line, amounts right, a semibold total; `bars` adds thin bars. */
export function breakdownList(
  hl: Hl,
  d: BreakdownData,
  bars: boolean,
): TemplateResult {
  const rows =
    d.dims.length > 1 && d.cfg.limit
      ? d.result.rows.slice(0, d.cfg.limit)
      : d.result.rows;
  const top = Math.max(1, ...rows.map((r) => r.total));
  return html`<div>
    <ul class="grid">
      ${rows.map(
        (r) =>
          html`<li
            class="flex min-h-11 items-center gap-3 border-t border-line py-2 first:border-t-0"
          >
            <div class="min-w-0 flex-1">
              <div class="truncate text-[13px] text-ink">
                ${rowLabel(hl, r, d.dims)}
              </div>
              <div class="truncate text-[11px] text-muted">
                ${rowSub(hl, r, d)}
              </div>
              ${bars ? bar(r.total / top) : nothing}
            </div>
            ${categoryButton(hl, r, d)}
            <span
              class="${cx(
                "flex-none text-right text-[13px] tabular-nums text-ink",
                amountCls(r.total),
              )}"
              >${fmtAmount(hl, r.total)}</span
            >
          </li>`,
      )}
    </ul>
    ${totalRow(hl, d.result)}
  </div>`;
}

const TH = "px-2 py-2 text-left text-[11px] font-medium text-muted";
const NUM = "px-2 py-2 text-right tabular-nums whitespace-nowrap";
const ROW_TH =
  "sticky left-0 bg-card px-2 py-2 text-left font-normal text-ink whitespace-nowrap";

const cell = (hl: Hl, n: number, extra = ""): TemplateResult =>
  html`<td class="${cx(NUM, amountCls(n) || "text-ink", extra)}">
    ${n ? fmtAmount(hl, n) : "–"}
  </td>`;

/** One dimension as a table: label, count, amount, and a total row. */
function flatTable(hl: Hl, d: BreakdownData): TemplateResult {
  const dim = d.dims[0];
  return html`<table class="w-full border-collapse text-[13px]">
    <thead>
      <tr class="border-b border-line">
        <th scope="col" class="${TH}">
          ${t(hl, `finance.breakdown.dim.${dim}`)}
        </th>
        <th scope="col" class="${cx(TH, "text-right")}">
          ${t(hl, "finance.breakdown.count")}
        </th>
        <th scope="col" class="${cx(TH, "text-right")}">
          ${t(hl, "finance.breakdown.amount")}
        </th>
      </tr>
    </thead>
    <tbody class="divide-y divide-line">
      ${d.result.rows.map(
        (r) =>
          html`<tr>
            <th scope="row" class="${ROW_TH}">
              ${keyLabel(hl, dim, r.key[dim])}
            </th>
            <td class="${cx(NUM, "text-muted")}">${r.count}</td>
            ${cell(hl, r.total)}
          </tr>`,
      )}
    </tbody>
    <tfoot>
      <tr class="border-t border-line font-semibold">
        <th scope="row" class="${cx(ROW_TH, "font-semibold")}">
          ${t(hl, "finance.breakdown.total")}
        </th>
        <td class="${cx(NUM, "text-muted")}">${d.result.count}</td>
        ${cell(hl, d.result.total)}
      </tr>
    </tfoot>
  </table>`;
}

/** Two dimensions as a pivot: dates as columns, the other as rows, totals both ways. */
function pivotTable(hl: Hl, d: BreakdownData): TemplateResult {
  const p = pivot(
    d.result.rows,
    [d.dims[0], d.dims[1]],
    d.cfg.limit || undefined,
  );
  return html`<table class="w-full border-collapse text-[13px]">
    <thead>
      <tr class="border-b border-line">
        <th scope="col" class="${cx(TH, "sticky left-0 bg-card")}">
          ${t(hl, `finance.breakdown.dim.${p.rowDim}`)}
        </th>
        ${p.cols.map(
          (c) =>
            html`<th
              scope="col"
              class="${cx(TH, "whitespace-nowrap text-right")}"
            >
              ${keyLabel(hl, p.colDim, c)}
            </th>`,
        )}
        <th scope="col" class="${cx(TH, "text-right")}">
          ${t(hl, "finance.breakdown.total")}
        </th>
      </tr>
    </thead>
    <tbody class="divide-y divide-line">
      ${p.rows.map(
        (r) =>
          html`<tr>
            <th scope="row" class="${ROW_TH}">${keyLabel(hl, p.rowDim, r)}</th>
            ${p.cols.map((c) => cell(hl, cellOf(p, r, c)))}
            ${cell(hl, p.rowTotals.get(r) ?? 0, "font-semibold")}
          </tr>`,
      )}
    </tbody>
    <tfoot>
      <tr class="border-t border-line font-semibold">
        <th scope="row" class="${cx(ROW_TH, "font-semibold")}">
          ${t(hl, "finance.breakdown.total")}
        </th>
        ${p.cols.map((c) => cell(hl, p.colTotals.get(c) ?? 0))}
        ${cell(hl, d.result.total)}
      </tr>
    </tfoot>
  </table>`;
}

/** The table view: a pivot for two dimensions, else label / count / amount. */
export const breakdownTable = (hl: Hl, d: BreakdownData): TemplateResult =>
  scrollRegion(
    t(hl, "finance.breakdown.table_label"),
    d.dims.length > 1 ? pivotTable(hl, d) : flatTable(hl, d),
  );

// "vorige periode", "de 7 dagen ervoor", …
function spanText(hl: Hl, range: BankRange, partial: boolean): string {
  if ("period" in range)
    return t(
      hl,
      partial
        ? "finance.breakdown.span.period_partial"
        : "finance.breakdown.span.period",
    );
  if ("days" in range)
    return t(hl, "finance.breakdown.span.days", { count: range.days });
  if ("months" in range)
    return t(hl, "finance.breakdown.span.months", { count: range.months });
  return t(hl, "finance.breakdown.span.range");
}

/** "€ 40 meer dan vorige periode op dezelfde dag" (or minder / evenveel). */
export function compareLine(
  hl: Hl,
  cmp: Comparison,
  range: BankRange,
): TemplateResult {
  const span = spanText(hl, range, cmp.partial);
  const amount = fmtEuro(hl, Math.abs(cmp.diff));
  let key = "finance.breakdown.same";
  if (Math.round(cmp.diff) > 0) key = "finance.breakdown.more";
  else if (Math.round(cmp.diff) < 0) key = "finance.breakdown.less";
  return html`<p class="text-[12px] text-ink2">
    ${t(hl, key, { amount, span })}
  </p>`;
}

/** "18 dec – 25 jan": the range a result covers. */
export const rangeText = (hl: Hl, r: { start: string; end: string }): string =>
  r.start === r.end
    ? shortDate(hl, r.start)
    : `${shortDate(hl, r.start)} – ${shortDate(hl, r.end)}`;
