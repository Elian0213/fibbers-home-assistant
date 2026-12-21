/* ================================================================== *
 * bank-format — pure date and label helpers the bank cards share. Bank dates
 * are "YYYY-MM-DD" local days; they are parsed at noon so a DST switch never
 * moves them to another day.
 * ================================================================== */
import { langOf, t } from "@shared/i18n";

import type { BankPeriodInfo } from "./bank-api";
import { isoDay } from "./model";

/** "YYYY-MM-DD" → a local Date at noon. */
export const parseDay = (iso: string): Date => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};

/** The day `n` days after `iso` (negative goes back). */
export const addDays = (iso: string, n: number): string => {
  const d = parseDay(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};

/** Whole days from `a` to `b` (b − a). */
export const daysBetween = (a: string, b: string): number =>
  Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400e3);

/** Today as the bridge counts it: the period's start plus `day - 1`. */
export const bridgeToday = (p: Pick<BankPeriodInfo, "start" | "day">): string =>
  addDays(p.start, p.day - 1);

/** The first day of the month `n` months after the month of `iso`. */
export const monthStart = (iso: string, n = 0): string => {
  const d = parseDay(iso);
  return isoDay(new Date(d.getFullYear(), d.getMonth() + n, 1, 12));
};

/** "zo 20 dec" / "Sun 20 Dec". */
export const dayLabel = (hl: unknown, iso: string): string =>
  parseDay(iso)
    .toLocaleDateString(langOf(hl), {
      weekday: "short",
      day: "numeric",
      month: "short",
    })
    .replace(/\./g, "");

/** "20 dec" — a short date without the weekday. */
export const shortDate = (hl: unknown, iso: string): string =>
  parseDay(iso)
    .toLocaleDateString(langOf(hl), { day: "numeric", month: "short" })
    .replace(/\./g, "");

/** "21 dec – 27 dec". */
export const dateRange = (hl: unknown, start: string, end: string): string =>
  `${shortDate(hl, start)} – ${shortDate(hl, end)}`;

/** "1 juli 2027". */
export const longDate = (hl: unknown, iso: string): string =>
  parseDay(iso)
    .toLocaleDateString(langOf(hl), {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .replace(/\./g, "");

/** "dec 2026" for a "YYYY-MM" month key. */
export const monthLabel = (hl: unknown, ym: string): string =>
  parseDay(`${ym}-01`)
    .toLocaleDateString(langOf(hl), { month: "short", year: "numeric" })
    .replace(/\./g, "");

/** A day header: "Vandaag · zo 20 dec", "Gisteren · za 19 dec" or "vr 18 dec". */
export function dayHeading(hl: unknown, iso: string, today: string): string {
  const label = dayLabel(hl, iso);
  const ago = daysBetween(iso, today);
  if (ago === 0) return `${t(hl, "finance.accounts.today")} · ${label}`;
  if (ago === 1) return `${t(hl, "finance.accounts.yesterday")} · ${label}`;
  return label;
}

/** "checking_1234" or "NL00BANK0001234" → "···1234"; other keys unchanged. */
export const maskAccount = (key: string): string => {
  const m = /(\d{4})$/.exec(key);
  return m ? `···${m[1]}` : key;
};
