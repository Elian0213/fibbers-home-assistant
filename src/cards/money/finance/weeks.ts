/* The seven days fibbers-week shows, from the next ones back to the first payments:
 * which days, how they are called and how a past day did. Also when a touch is a swipe
 * to other days. */
import { t } from "@shared/i18n";

import type { PastDayResult } from "../bank-api";
import { addDays } from "../bank-format";
import { date, euros } from "./format";

const WEEK = 7;

// A swipe is at least this far sideways, in pixels.
const SWIPE = 50;

export interface DayRange {
  start: string;
  end: string;
}

/**
 * The days `back` steps before the next seven, which start today. A step is
 * always the seven days right before the ones shown.
 */
export function weekRange(today: string, back: number): DayRange {
  const start = addDays(today, -WEEK * back);
  return { start, end: addDays(start, WEEK - 1) };
}

/** What the highest amount can be, in usual days, before it is cut off. */
const MOST_USUAL = 3;

/** How amounts are drawn: `top` fills a column or a bar, more than that is cut off. */
export interface Scale {
  top: number;
  cut: (amount: number) => boolean;
}

/**
 * The scale of seven amounts next to a usual day. One very high amount would push the line of
 * the usual day down to the amounts, so the scale stops at three usual days.
 */
export function scaleOf(amounts: number[], usual: number | null): Scale {
  const highest = Math.max(1, usual ?? 0, ...amounts);
  const top = usual
    ? Math.max(1, Math.min(highest, MOST_USUAL * usual))
    : highest;
  return { top, cut: (amount) => amount > top };
}

export const daysOf = ({ start }: DayRange): string[] =>
  Array.from({ length: WEEK }, (_, i) => addDays(start, i));

/** Whether nothing was paid before these days. */
export const isOldest = (
  { start }: DayRange,
  firstDay: string | null | undefined,
): boolean => firstDay === null || (!!firstDay && start <= firstDay);

/** "9 – 15 Dec", "25 Nov – 1 Dec", "28 Dec 2030 – 3 Jan": the year when it isn't today's. */
export function rangeText(
  hl: unknown,
  { start, end }: DayRange,
  today: string,
): string {
  const year = (iso: string): string => iso.slice(0, 4);
  const sameYear = year(start) === year(end);
  const short = (iso: string): string => date(hl, iso);
  const written = (iso: string): string =>
    year(iso) === year(today) ? short(iso) : `${short(iso)} ${year(iso)}`;
  // "21 – 27 Dec 2030": what both days have is said once.
  if (start.slice(0, 7) === end.slice(0, 7))
    return `${Number(start.slice(8))} – ${written(end)}`;
  return `${sameYear ? short(start) : written(start)} – ${written(end)}`;
}

/** The heading of a view and the line below it; `spent` once it is known. */
export function weekTitle(
  hl: unknown,
  today: string,
  back: number,
  spent: number | null,
): { title: string; sub: string } {
  const range = rangeText(hl, weekRange(today, back), today);
  if (!back) return { title: t(hl, "money.today.week"), sub: range };
  const total =
    spent == null
      ? ""
      : t(hl, "money.week.spent", { amount: euros(hl, spent) });
  return back === 1
    ? {
        title: t(hl, "money.week.last"),
        sub: [range, total].filter(Boolean).join(" · "),
      }
    : { title: range, sub: total };
}

/** How a past day did. `quiet` has no verdict: no budget, or more came back than went out. */
export type DayState = "within" | "over" | "open" | "quiet";

/** The bridge's verdict; the amounts here are rounded. */
export function dayState(d: PastDayResult): DayState {
  if (!d.complete) return "open";
  if (d.within == null || d.spent < 0) return "quiet";
  return d.within ? "within" : "over";
}

/** "Saturday 19 December, €64 spent, over budget". */
export function dayLabel(hl: unknown, name: string, d: PastDayResult): string {
  const state = dayState(d);
  const amount = t(hl, "money.week.spent", { amount: euros(hl, d.spent) });
  return [name, amount, state === "quiet" ? "" : t(hl, `money.week.${state}`)]
    .filter(Boolean)
    .join(", ");
}

/**
 * The name of a day's button: what it shows first ("Sat 1"), then `label`, then
 * whatever else it shows that `label` doesn't say.
 */
export function shownFirst(
  label: string,
  first: string,
  ...also: string[]
): string {
  const rest = also.filter((text) => text && !label.includes(text));
  return [...(label.startsWith(first) ? [] : [first]), label, ...rest].join(
    ", ",
  );
}

/**
 * Which way a touch that ended `dx`, `dy` from its start goes: 1 is back in
 * time, -1 forward, 0 no swipe. Scrolling the page is mostly up or down.
 */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx > 0 ? 1 : -1;
}
