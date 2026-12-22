/* ================================================================== *
 * insights — reads the day budget's `insights`: how the last seven days
 * went, what goes well and what to watch. The bridge picks the lines and
 * their order.
 * ================================================================== */
import { isDay, list, numOr, obj, str, type Obj } from "./attrs";

export interface PastDay {
  date: string;
  spent: number;
  /** False while the bank hasn't reported the day. */
  known: boolean;
}

/** One line: what it is about, its values and the window or page behind it. */
export interface InsightLine {
  kind: string;
  params: Obj;
  opens: string;
}

export interface Insights {
  /** What a day usually costs. */
  perDay: number;
  /** Days in a row at or under usual, back from yesterday. */
  streak: number;
  days: PastDay[];
  good: InsightLine[];
  watch: InsightLine[];
}

function pastDay(v: unknown): PastDay | null {
  const d = obj(v);
  if (!d || !isDay(d.date)) return null;
  return {
    date: str(d.date),
    spent: numOr(d.spent, 0),
    known: d.known !== false,
  };
}

function line(v: unknown): InsightLine | null {
  const l = obj(v);
  if (!l || !str(l.kind)) return null;
  return {
    kind: str(l.kind),
    params: obj(l.params) ?? {},
    opens: str(l.opens),
  };
}

/** The insights, or null from a bridge without them. */
export function readInsights(v: unknown): Insights | null {
  const o = obj(v);
  const days = list(o?.days, pastDay);
  if (!o || !days.length) return null;
  return {
    perDay: numOr(o.per_day, 0),
    streak: numOr(o.streak, 0),
    days,
    good: list(o.good, line),
    watch: list(o.watch, line),
  };
}

/** Whether a day the bank has reported stayed at or under usual. */
export const underUsual = (d: PastDay, perDay: number): boolean =>
  d.known && d.spent <= perDay;
