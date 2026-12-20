/* ================================================================== *
 * bank-periods-views — the table of fibbers-bank-periods: one row per salary
 * period with income, fixed, variable, per day and saved, scrolling sideways
 * in its own box on narrow cards.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import { shortDate } from "./bank-format";
import type { PeriodLine } from "./bank-periods-rows";
import { amountCls, fmtAmount, scrollRegion } from "./bank-views";

type Hl = HomeAssistant | undefined;

const COLS = ["income", "fixed", "variable", "per_day", "saved"] as const;

const TH =
  "px-2 py-2 text-right text-[11px] font-medium whitespace-nowrap text-muted";
const TD = "px-2 py-2 text-right tabular-nums whitespace-nowrap";

function perDayCell(hl: Hl, l: PeriodLine): TemplateResult {
  return html`<td class="${cx(TD, l.overBudget ? "text-red" : "text-ink")}">
    ${fmtAmount(hl, l.perDay)}
    ${
      l.overBudget
        ? html`<span class="sr-only"
            >${t(hl, "finance.periods.over_budget")}</span
          >`
        : nothing
    }
  </td>`;
}

function line(hl: Hl, l: PeriodLine): TemplateResult {
  return html`<tr>
    <th
      scope="row"
      class="sticky left-0 bg-card px-2 py-2 text-left font-normal whitespace-nowrap text-ink"
    >
      ${shortDate(hl, l.start)}${
        l.running
          ? html`<span class="text-muted">
              · ${t(hl, "finance.periods.running")}</span
            >`
          : nothing
      }
    </th>
    <td class="${cx(TD, "text-ink2")}">${l.days}</td>
    <td class="${cx(TD, "text-ink")}">${fmtAmount(hl, l.income)}</td>
    <td class="${cx(TD, "text-ink")}">${fmtAmount(hl, l.fixed)}</td>
    <td class="${cx(TD, "text-ink")}">${fmtAmount(hl, l.variable)}</td>
    ${perDayCell(hl, l)}
    <td class="${cx(TD, amountCls(l.saved) || "text-ink")}">
      ${fmtAmount(hl, l.saved)}
    </td>
  </tr>`;
}

/**
 * The periods table, newest first, in a keyboard-scrollable box. A per-day
 * amount above `dailyBudget` is red, and a line under the table says so.
 */
export function periodsTable(
  hl: Hl,
  lines: PeriodLine[],
  dailyBudget?: number | null,
): TemplateResult {
  const caption = t(hl, "finance.periods.title");
  const table = html`<table class="w-full border-collapse text-[13px]">
    <caption class="sr-only">
      ${caption}
    </caption>
    <thead>
      <tr class="border-b border-line">
        <th scope="col" class="${cx(TH, "sticky left-0 bg-card text-left")}">
          ${t(hl, "finance.periods.col.start")}
        </th>
        <th scope="col" class="${TH}">${t(hl, "finance.periods.col.days")}</th>
        ${COLS.map(
          (c) =>
            html`<th scope="col" class="${TH}">
              ${t(hl, `finance.periods.col.${c}`)}
            </th>`,
        )}
      </tr>
    </thead>
    <tbody class="divide-y divide-line">
      ${lines.map((l) => line(hl, l))}
    </tbody>
  </table>`;
  return html`${scrollRegion(caption, table)}
  ${
    dailyBudget && lines.some((l) => l.overBudget)
      ? html`<p class="text-[12px] text-muted">
          ${t(hl, "finance.periods.over_note", {
            budget: fmtAmount(hl, dailyBudget),
          })}
        </p>`
      : nothing
  }`;
}
