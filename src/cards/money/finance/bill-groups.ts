/* ================================================================== *
 * bill-groups — bills that belong together as one row (the parts of a
 * rent, the fees of every bank account), and the sections the bills window
 * shows them in: late, this week, next week, after that, and paid.
 * ================================================================== */
import { t } from "@shared/i18n";

import { addDays, parseDay } from "../bank-format";
import type { Bill, BillGroup, Ready } from "./day-budget";

/** One bill, or the bills of one group. */
export interface BillRow {
  name: string;
  /** Set when the row stands for several bills. */
  group: BillGroup | null;
  /** The first and the last day a part is due. */
  start: string;
  end: string;
  total: number;
  parts: Bill[];
}

/** What the bills cost together. */
export const billsTotal = (bills: Bill[]): number =>
  bills.reduce((sum, b) => sum + b.amount, 0);

function billRow(parts: Bill[]): BillRow {
  const days = parts.map((b) => b.date).sort();
  return {
    name: parts[0].name,
    group: parts.length > 1 ? parts[0].group : null,
    start: days[0],
    end: days[days.length - 1],
    total: billsTotal(parts),
    parts,
  };
}

/**
 * Bills with the same group as one row, in the place of its first; with
 * `sameDay` only those due on one day. A bill alone in its group stays
 * itself.
 */
export function groupBills(bills: Bill[], { sameDay = false } = {}): BillRow[] {
  const rows = new Map<string, Bill[]>();
  bills.forEach((b, i) => {
    let key = String(i);
    if (b.group) key = sameDay ? `${b.group} ${b.date}` : b.group;
    rows.set(key, [...(rows.get(key) ?? []), b]);
  });
  return [...rows.values()].map(billRow);
}

/** "Rent" for the bills of a group, else the bill's own name. */
export const billRowName = (hl: unknown, row: BillRow): string =>
  row.group ? t(hl, `money.bills.name.${row.group}`) : row.name;

/**
 * What is ready for a row in the account set aside, as the bridge has it: the
 * bill's own, or its group's when the row is all of that group.
 */
export function readyFor({
  parts,
}: BillRow): (Ready & { account: string }) | null {
  const found = parts.find((b) => b.setAside)?.setAside;
  if (!found) return null;
  const { account, own, group, groupCount } = found;
  if (parts.length === 1) return { account, ...own };
  return parts.length === groupCount ? { account, ...group } : null;
}

// ---- the sections of the bills window ---------------------------------------

export type BillSectionKey =
  "late" | "this_week" | "next_week" | "after" | "paid";

const SECTIONS: BillSectionKey[] = [
  "late",
  "this_week",
  "next_week",
  "after",
  "paid",
];

export interface BillSection {
  key: BillSectionKey;
  total: number;
  rows: BillRow[];
}

/** The Monday and Sunday of the week after `today`. */
export function nextWeek(today: string): { start: string; end: string } {
  // getDay() counts Sunday as 0.
  const toMonday = 8 - (parseDay(today).getDay() || 7);
  const start = addDays(today, toMonday);
  return { start, end: addDays(start, 6) };
}

/**
 * The bills in the order of the window, sections without bills left out. A
 * paid bill stands on the day it was paid. One that isn't seen yet is still
 * this week's, whatever its day.
 */
export function billSections(bills: Bill[], today: string): BillSection[] {
  const next = nextWeek(today);
  const sectionOf = (b: Bill): BillSectionKey => {
    if (b.status !== "open") return b.status;
    if (b.date < next.start) return "this_week";
    return b.date <= next.end ? "next_week" : "after";
  };
  const dated = bills
    .map((b) => ({ ...b, date: b.paidOn ?? b.date }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return SECTIONS.map((key) => {
    const own = dated.filter((b) => sectionOf(b) === key);
    return { key, total: billsTotal(own), rows: groupBills(own) };
  }).filter((s) => s.rows.length);
}
