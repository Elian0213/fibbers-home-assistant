/* ================================================================== *
 * format — how the finance cards write money and dates, in the Home
 * Assistant language: whole euros on the cards, cents in payment lists,
 * days as "Thu 24 Dec". Every new finance card formats through here.
 * ================================================================== */
import { langOf } from "@shared/i18n";

import { longDate, monthLabel, parseDay } from "../bank-format";
import { fmtEuro } from "../model";

/** "€1,235": whole euros, for the cards. */
export const euros = (hl: unknown, n: number): string =>
  fmtEuro(hl, Math.round(n));

/** "€11.36": with cents, for payment lists. */
export const exactEuros = (hl: unknown, n: number): string => fmtEuro(hl, n, 2);

/** "2.8k": a compact amount under a bar, where there is no room for euros. */
export const compact = (hl: unknown, n: number): string =>
  new Intl.NumberFormat(langOf(hl), {
    notation: "compact",
    maximumFractionDigits: 1,
  })
    .format(n)
    .replace("-", "\u2212")
    .toLowerCase();

// A real minus sign lines up with the plus in tabular figures.
const MINUS = "\u2212";

/**
 * "+€140" / "−€11": an amount with its sign, money in or out.
 * @param exact — with cents (payment lists)
 */
export function signedEuros(hl: unknown, n: number, exact = false): string {
  const abs = exact ? exactEuros(hl, Math.abs(n)) : euros(hl, Math.abs(n));
  if (Math.round(n * (exact ? 100 : 1)) === 0) return abs;
  return `${n < 0 ? MINUS : "+"}${abs}`;
}

// The named parts of a day in the reader's language, without the commas and
// dots some locales add.
function dayParts(
  hl: unknown,
  iso: string,
  opts: Intl.DateTimeFormatOptions,
): Partial<Record<Intl.DateTimeFormatPartTypes, string>> {
  const parts = new Intl.DateTimeFormat(langOf(hl), opts).formatToParts(
    parseDay(iso),
  );
  return Object.fromEntries(
    parts.map((p) => [p.type, p.value.replace(/\./g, "")]),
  );
}

/** "Thu 24 Dec": weekday, day, month in that order in every language. */
export function day(hl: unknown, iso: string): string {
  const p = dayParts(hl, iso, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return `${p.weekday} ${p.day} ${p.month}`;
}

/** "Thu": the short weekday. */
export const weekday = (hl: unknown, iso: string): string =>
  dayParts(hl, iso, { weekday: "short" }).weekday ?? "";

/** "24 Dec". */
export function date(hl: unknown, iso: string): string {
  const p = dayParts(hl, iso, { day: "numeric", month: "short" });
  return `${p.day} ${p.month}`;
}

/** "24 December 2031". */
export const fullDate = longDate;

/** "Dec 2031" for a "YYYY-MM" key. */
export const month = monthLabel;

/** "December 2031" for a "YYYY-MM" key. */
export const monthLong = (hl: unknown, ym: string): string =>
  parseDay(`${ym}-01`).toLocaleDateString(langOf(hl), {
    month: "long",
    year: "numeric",
  });

/** "Dec" for a "YYYY-MM" key: a month strip's column label. */
export const monthShort = (hl: unknown, ym: string): string =>
  parseDay(`${ym}-01`)
    .toLocaleDateString(langOf(hl), { month: "short" })
    .replace(/\./g, "");

/** "38 minutes ago", "3 hours ago", "yesterday": how long ago `iso` was. */
export function ago(hl: unknown, iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  const rtf = new Intl.RelativeTimeFormat(langOf(hl), { numeric: "auto" });
  // "now", not "this minute".
  if (minutes < 1) return rtf.format(0, "second");
  if (minutes < 60) return rtf.format(-minutes, "minute");
  if (minutes < 24 * 60) return rtf.format(-Math.round(minutes / 60), "hour");
  return rtf.format(-Math.round(minutes / (24 * 60)), "day");
}
