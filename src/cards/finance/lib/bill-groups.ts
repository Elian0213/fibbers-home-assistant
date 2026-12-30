/* Bills that belong together as one row (the parts of a rent, the fees of every bank
 * account), and what is late, open and paid. */
import { t } from "@shared/i18n";

import type { Bill, BillGroup, BillStatus, Ready } from "./day-budget";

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
const billsTotal = (bills: Bill[]): number =>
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

/**
 * The bills in the order of the window, by the day they are due. A paid bill stands on the day it was
 * paid.
 */
export function billSections(bills: Bill[]): Record<BillStatus, BillRow[]> {
  const dated = bills
    .map((b) => ({ ...b, date: b.paidOn ?? b.date }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows = (status: BillStatus): BillRow[] =>
    groupBills(dated.filter((b) => b.status === status));
  return { late: rows("late"), open: rows("open"), paid: rows("paid") };
}
