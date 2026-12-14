/* ================================================================== *
 * keypad — the amount string behind the expense keypad ("12,50"). Pure.
 * ================================================================== */

/** Append a keypad key to an amount string ("12,5" style, max two decimals). */
export function typeKey(current: string, key: string): string {
  if (key === "back") return current.slice(0, -1);
  if (key === ",")
    return current.includes(",") ? current : `${current || "0"},`;
  const [, dec] = current.split(",");
  if (dec != null && dec.length >= 2) return current;
  if (current === "0") return key;
  return current.length >= 7 ? current : current + key;
}

/** The amount string as a number ("12,5" → 12.5). */
export const parseAmount = (s: string): number =>
  Number(s.replace(",", ".")) || 0;
