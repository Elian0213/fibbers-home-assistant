/* An amount as text, and what was typed read back in the reader's own notation, cents included. */

import { langOf } from "@shared/i18n";

import { euros, exactEuros } from "./format";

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
