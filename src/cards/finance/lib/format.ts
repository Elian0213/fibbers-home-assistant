/* How the finance cards write money and dates, in the Home Assistant language: whole
 * euros on the cards, cents in payment lists, days as "Thu 24 Dec". Every new finance
 * card formats through here. */
import { langOf } from "@shared/i18n";

import { daysBetween, isoDay, parseDay } from "../bank-format";

// A real minus sign lines up with the plus in tabular figures.
const MINUS = "\u2212";

function inEuros(hl: unknown, n: number, decimals: number): string {
  const opts: Intl.NumberFormatOptions = {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  };
  try {
    return new Intl.NumberFormat(langOf(hl), opts).format(n);
  } catch (_) {
    return new Intl.NumberFormat("nl", opts).format(n);
  }
}

// Rounded without its sign, so -422.5 and 422.5 are both 423.
const written = (hl: unknown, n: number, decimals: number): string => {
  const size = Math.round(Math.abs(n) * 10 ** decimals) / 10 ** decimals;
  const amount = inEuros(hl, size, decimals);
  return n < 0 && size > 0 ? `${MINUS}${amount}` : amount;
};

/** "€1,235" / "−€93": whole euros, for the cards. */
export const euros = (hl: unknown, n: number): string => written(hl, n, 0);

/** "€845" or "€77.50": cents only when there are any, for an amount in a sentence. */
export const plainEuros = (hl: unknown, n: number): string =>
  written(hl, n, Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2);

/** "€12.34": with cents, for the windows. */
export const exactEuros = (hl: unknown, n: number): string => written(hl, n, 2);

/** "2.8k", "171": an amount under a bar, where there is no room for euros. */
export const compact = (hl: unknown, n: number): string =>
  new Intl.NumberFormat(langOf(hl), {
    notation: "compact",
    maximumFractionDigits: Math.abs(n) < 1000 ? 0 : 1,
  })
    .format(n)
    .replace("-", MINUS)
    .toLowerCase();

/**
 * "+3.3k", "−1.2k", "+1k", "+250": an amount with its sign where a full one
 * doesn't fit. One decimal, unless it is a round thousand.
 */
export function shortEuros(hl: unknown, n: number): string {
  const size = Math.round(Math.abs(n));
  const amount = new Intl.NumberFormat(langOf(hl), {
    notation: "compact",
    minimumFractionDigits: size % 1000 && size >= 1000 ? 1 : 0,
    maximumFractionDigits: size >= 1000 ? 1 : 0,
  })
    .format(size)
    .toLowerCase();
  if (!size) return amount;
  return `${n < 0 ? MINUS : "+"}${amount}`;
}

// What fits in a column: "€123", "−€12".
const MAX_CHARS = 5;

function inColumn(hl: unknown, n: number, amount: string): string {
  if (amount.length <= MAX_CHARS) return amount;
  // "12.3k" is still too wide with a minus.
  return compact(hl, Math.abs(n) < 10_000 ? n : Math.round(n / 1000) * 1000);
}

/** An amount in a narrow column; a long one short and without its euro sign. */
export const columnEuros = (hl: unknown, n: number): string =>
  inColumn(hl, n, euros(hl, n));

/** "1,000", "−200", "12k": the same, never with a euro sign. */
export const columnAmount = (hl: unknown, n: number): string =>
  inColumn(hl, n, euros(hl, n).replace(/\s*€\s*/, ""));

/**
 * "+€140" / "−€11": an amount with its sign, money in or out.
 * @param exact — with cents (payment lists)
 */
export function signedEuros(hl: unknown, n: number, exact = false): string {
  const amount = exact ? exactEuros(hl, n) : euros(hl, n);
  return Math.round(n * (exact ? 100 : 1)) > 0 ? `+${amount}` : amount;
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

const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

/** "Thursday". */
export const longWeekday = (hl: unknown, iso: string): string =>
  capital(dayParts(hl, iso, { weekday: "long" }).weekday ?? "");

/** "24 Dec". */
export function date(hl: unknown, iso: string): string {
  const p = dayParts(hl, iso, { day: "numeric", month: "short" });
  return `${p.day} ${p.month}`;
}

/** "Monday 3 March": a day in full, for the Today page. */
export function longDay(hl: unknown, iso: string): string {
  const p = dayParts(hl, iso, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return capital(`${p.weekday} ${p.day} ${p.month}`);
}

/** "24 December 2031". */
export function fullDate(hl: unknown, iso: string): string {
  const p = dayParts(hl, iso, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `${p.day} ${p.month} ${p.year}`;
}

/** "December 2031" for a "YYYY-MM" key: a heading, so with a capital. */
export const monthLong = (hl: unknown, ym: string): string =>
  capital(
    parseDay(`${ym}-01`).toLocaleDateString(langOf(hl), {
      month: "long",
      year: "numeric",
    }),
  );

/** "December" for a "YYYY-MM" key. */
export const monthName = (hl: unknown, ym: string): string =>
  parseDay(`${ym}-01`).toLocaleDateString(langOf(hl), { month: "long" });

/** "Dec" for a "YYYY-MM" key: a column label. */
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

/** "21 March": a day in a sentence or a heading. */
export function longDate(hl: unknown, iso: string): string {
  const p = dayParts(hl, iso, { day: "numeric", month: "long" });
  return `${p.day} ${p.month}`;
}

/** "21 March", of a moment. */
export const dayMonth = (hl: unknown, moment: string): string =>
  longDate(hl, isoDay(new Date(moment)));

/** "In 4 days", "Tomorrow", "Yesterday": a day as seen from `today`. */
export const fromToday = (hl: unknown, iso: string, today: string): string =>
  capital(
    new Intl.RelativeTimeFormat(langOf(hl), { numeric: "auto" }).format(
      daysBetween(today, iso),
      "day",
    ),
  );
