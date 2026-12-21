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

import type { BankCommand, BankQuery } from "./bank-api";
import { fmtEuro } from "./model";

type Hl = HomeAssistant | undefined;

/** A short muted line in place of a card's content. */
export const bankNotice = (text: string): TemplateResult =>
  html`<p class="text-[13px] text-muted" role="status">${text}</p>`;

/** The notice for a query without a value yet (no bridge, failed, loading); null once it has one. */
export function queryNotice<C extends BankCommand>(
  hl: Hl,
  q: BankQuery<C>,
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

/** The fill colours of {@link thinBar}. */
export type BarTone = "accent" | "blue" | "red";

const BAR_FILL: Record<BarTone, string> = {
  accent: "bg-accent",
  blue: "bg-blue",
  red: "bg-red",
};

/**
 * A thin bar filled to `frac` (0–1), green by default; red when the amount
 * behind it is negative, or the `tone` given.
 */
export function thinBar(
  frac: number,
  label: string,
  { negative = false, tone }: { negative?: boolean; tone?: BarTone } = {},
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
      class="${cx("h-full rounded-full", BAR_FILL[tone ?? (negative ? "red" : "accent")])}"
      style="width:${pct}%"
    ></div>
  </div>`;
}

/** Options for {@link statTile}. */
export interface StatTileOpts {
  /** A muted line under the value. */
  sub?: string;
  /** The value's colour (default text-ink). */
  valueCls?: string;
  /** `lg` (default) for a figure, `md` for a row of smaller ones. */
  size?: "lg" | "md";
}

/** A figure on card2: a label over a value, with an optional muted line. */
export function statTile(
  label: string,
  value: string,
  { sub, valueCls = "text-ink", size = "lg" }: StatTileOpts = {},
): TemplateResult {
  const lg = size === "lg";
  return html`<div
    class="${cx(
      "grid content-start rounded-[12px] bg-card2",
      lg ? "gap-1 p-3" : "gap-0.5 px-3 py-2.5",
    )}"
  >
    <div class="text-[12px] leading-snug text-ink2">${label}</div>
    <div
      class="${cx(
        "font-semibold leading-tight tabular-nums",
        lg ? "text-[20px]" : "whitespace-nowrap text-[16px]",
        valueCls,
      )}"
    >
      ${value}
    </div>
    ${sub ? html`<div class="truncate text-[12px] text-muted">${sub}</div>` : nothing}
  </div>`;
}

/** A legend entry: a colour swatch, its label and optionally an amount. */
export const swatch = (
  background: string,
  label: string,
  value?: string,
): TemplateResult =>
  html`<span class="flex items-center gap-1.5">
    <span
      class="h-2.5 w-2.5 flex-none rounded-[3px]"
      style="background:${background}"
      aria-hidden="true"
    ></span>
    ${label}
    ${value ? html`<span class="tabular-nums text-ink">${value}</span>` : nothing}
  </span>`;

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
