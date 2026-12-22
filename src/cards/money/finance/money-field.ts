/* ================================================================== *
 * money-field — an amount to type, between a minus and a plus button. It
 * reads what is typed in the reader's own notation, cents included.
 * ================================================================== */
import { html, type TemplateResult } from "lit";

import { langOf } from "@shared/i18n";
import { cx } from "@shared/variants";

import { euros, exactEuros } from "./format";
import { iconButton } from "./parts";

export const STEP = 10;

/** "€180", or "€12.50" when there are cents. */
export const amountText = (hl: unknown, n: number): string =>
  Number.isInteger(n) ? euros(hl, n) : exactEuros(hl, n);

/**
 * What was typed as an amount: "€1,234.50" in English, "1.234,50" in Dutch.
 * One separator with one or two digits after it is a decimal point in any
 * language. Null when it isn't an amount.
 */
export function parseMoney(hl: unknown, text: string): number | null {
  const typed = text.replace(/[€\s\u00a0\u202f]/g, "");
  if (!/^\d[\d.,]*$|^[.,]\d+$/.test(typed)) return null;
  const decimal =
    new Intl.NumberFormat(langOf(hl))
      .formatToParts(1.5)
      .find((p) => p.type === "decimal")?.value ?? ".";
  const separators = typed.match(/[.,]/g) ?? [];
  const last = Math.max(typed.lastIndexOf("."), typed.lastIndexOf(","));
  const cents = typed.length - last - 1;
  const isDecimal =
    last >= 0 &&
    cents <= 2 &&
    (typed[last] === decimal || separators.length === 1);
  const whole = (isDecimal ? typed.slice(0, last) : typed).replace(/[.,]/g, "");
  const fraction = isDecimal ? typed.slice(last + 1) : "";
  return Number(`${whole || 0}.${fraction || 0}`);
}

export interface MoneyFieldOptions {
  /** The text in the field: what was typed, or the amount written out. */
  text: string;
  label: string;
  less: string;
  more: string;
  /** Classes of the field itself. */
  cls: string;
  onText: (text: string) => void;
  onStep: (by: number) => void;
  /** Leaving the field: write the amount out. */
  onBlur: () => void;
}

/** The field with its two buttons. */
export const moneyField = (o: MoneyFieldOptions): TemplateResult =>
  html`<div class="flex items-center gap-3">
    ${iconButton("minus", o.less, () => o.onStep(-STEP), "size-12")}
    <label class="min-w-0 flex-1">
      <span class="sr-only">${o.label}</span>
      <input
        type="text"
        inputmode="decimal"
        autocomplete="off"
        .value=${o.text}
        class="${cx(
          "w-full min-w-0 text-center text-[34px] font-bold tabular-nums",
          o.cls,
        )}"
        @input=${(e: Event) => o.onText((e.target as HTMLInputElement).value)}
        @blur=${o.onBlur}
      />
    </label>
    ${iconButton("plus", o.more, () => o.onStep(STEP), "size-12")}
  </div>`;
