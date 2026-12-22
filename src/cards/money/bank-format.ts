/* ================================================================== *
 * bank-format — pure date helpers the bank cards share. Bank dates
 * are "YYYY-MM-DD" local days; they are parsed at noon so a DST switch never
 * moves them to another day.
 * ================================================================== */
import { langOf } from "@shared/i18n";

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

/** "dec 2026" for a "YYYY-MM" month key. */
export const monthLabel = (hl: unknown, ym: string): string =>
  parseDay(`${ym}-01`)
    .toLocaleDateString(langOf(hl), { month: "short", year: "numeric" })
    .replace(/\./g, "");
