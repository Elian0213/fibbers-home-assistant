/* ================================================================== *
 * bank-views — template pieces and amount formats the bank-API cards share:
 * the muted notice (no bridge, loading, failed, empty), a list group with
 * hairline dividers, a label/value row, a thin bar and a scrollable table box.
 * Dates are formatted in bank-format.ts.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import type { BankCommand } from "./bank-api";
import type { BridgeQuery } from "./finance/store";
import { fmtEuro } from "./model";

type Hl = HomeAssistant | undefined;

/** A short muted line in place of a card's content. */
export const bankNotice = (text: string): TemplateResult =>
  html`<p class="text-[13px] text-muted" role="status">${text}</p>`;

/** The notice for a query without a value yet (no bridge, failed, loading); null once it has one. */
export function queryNotice<C extends BankCommand>(
  hl: Hl,
  q: BridgeQuery<C>,
): TemplateResult | null {
  if (!q.available) return bankNotice(t(hl, "finance.bank.unavailable"));
  if (q.value) return null;
  if (q.error) return bankNotice(q.error.message);
  return bankNotice(t(hl, "finance.bank.loading"));
}

/** Red for a negative amount; the minus sign carries it too. */
export const amountCls = (n: number | null | undefined): string =>
  n != null && n < 0 ? "text-red" : "";

/** "+€ 120" / "−€ 120" / "€ 0". */
export function signedEuro(hl: Hl, n: number, decimals = 0): string {
  const text = fmtEuro(hl, Math.abs(n), decimals);
  if (Number(Math.abs(n).toFixed(decimals)) === 0) return text;
  return n > 0 ? `+${text}` : `−${text}`;
}

/** "€ 120", or "−€ 120" for a negative amount (no plus sign). */
export const fmtAmount = (hl: Hl, n: number, decimals = 0): string =>
  n < 0 ? signedEuro(hl, n, decimals) : fmtEuro(hl, n, decimals);

/** Rows under each other with hairline dividers. */
export const listGroup = (items: unknown[]): TemplateResult =>
  html`<div class="grid divide-y divide-line">${items}</div>`;

/** A label (with an optional muted second line) and a value on the right. */
export function listRow(
  label: unknown,
  value: unknown,
  { sub, valueCls = "" }: { sub?: unknown; valueCls?: string } = {},
): TemplateResult {
  return html`<div class="flex min-h-11 items-center gap-3 py-2 text-[13px]">
    <div class="min-w-0 flex-1">
      <div class="truncate text-ink">${label}</div>
      ${
        sub
          ? html`<div class="truncate text-[12px] text-muted">${sub}</div>`
          : nothing
      }
    </div>
    <div class="${cx("flex-none text-right tabular-nums text-ink", valueCls)}">
      ${value}
    </div>
  </div>`;
}

/** A thin bar filled to `frac` (0–1); red when the amount behind it is negative. */
export function thinBar(
  frac: number,
  label: string,
  { negative = false }: { negative?: boolean } = {},
): TemplateResult {
  const pct = Math.round(Math.max(0, Math.min(1, frac)) * 100);
  return html`<div
    class="h-1.5 w-full overflow-hidden rounded-full bg-track"
    role="meter"
    aria-label=${label}
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow=${pct}
  >
    <div
      class="${cx("h-full rounded-full", negative ? "bg-red" : "bg-accent")}"
      style="width:${pct}%"
    ></div>
  </div>`;
}

/** A labelled, focusable box a wide table scrolls sideways in (keyboard too). */
export const scrollRegion = (label: string, table: TemplateResult) =>
  html`<div
    class="-mx-1 overflow-x-auto px-1"
    role="region"
    tabindex="0"
    aria-label=${label}
  >
    ${table}
  </div>`;
