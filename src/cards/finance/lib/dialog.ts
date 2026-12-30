/* What the finance dialog is made of. Every detail opens in one shared dialog
 * (foundation/window: centred on a desktop, a bottom sheet on a phone, focus
 * trapped, closed by ×, Escape, a tap outside or a swipe down, focus back on the
 * opener). Its body is one of the kinds below, each a small element
 * `fibbers-finance-<kind>` that receives the params as its config. Lists in a body show
 * 25 rows, then "Load more". */

import type { Mark } from "@/foundation/mark";

/** The bodies the finance dialog can show. */
export const DIALOG_KINDS = [
  "why",
  "spend",
  "day",
  "bills",
  "category",
  "income",
  "coming-in",
  "payments",
  "savings",
  "save-amount",
  "change-category",
  "month-table",
  "progress",
  "house",
  "payday-amount",
] as const;

export type DialogKind = (typeof DIALOG_KINDS)[number];

/** What kind of window it is, in front of its title; one to fill in has none. */
export const DIALOG_MARKS: Partial<Record<DialogKind, Mark>> = {
  why: { icon: "solar:calculator-minimalistic-bold-duotone" },
  day: { icon: "solar:calendar-bold-duotone" },
  payments: { icon: "solar:bill-list-bold-duotone" },
  progress: { glyph: "out" },
  bills: { glyph: "out" },
  category: { glyph: "out" },
  "month-table": { glyph: "out" },
  income: { glyph: "in", tone: "in" },
  "coming-in": { glyph: "in", tone: "in" },
  savings: { glyph: "saved", tone: "saved" },
  house: { glyph: "saved", tone: "saved" },
};

/** What a card passes when it opens a dialog. */
export interface DialogSpec {
  /** The heading: starts with the number the reader tapped. */
  title: string;
  /** The smaller text under it; a line break starts a second line. */
  subtitle?: string;
  /** The body's own data, handed to it as its config. */
  params?: Record<string, unknown>;
  /** The wider desktop dialog, for the month table. */
  wide?: boolean;
}

/** The card config the dialog builds its body from. */
export const dialogCard = (
  kind: DialogKind,
  params: Record<string, unknown> = {},
): Record<string, unknown> => ({
  ...params,
  type: `custom:fibbers-finance-${kind}`,
});

/** Rows a list shows at first, and each "Load more" adds. */
export const PAGE_SIZE = 25;

/** The rows shown after `pages` presses of "Load more", and whether more wait. */
export function page<T>(
  rows: T[],
  pages: number,
): { shown: T[]; more: boolean } {
  const n = PAGE_SIZE * (pages + 1);
  return { shown: rows.slice(0, n), more: rows.length > n };
}
