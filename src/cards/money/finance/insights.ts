/* ================================================================== *
 * insights — reads the day budget's `insights`: what was spent against the
 * plan since payday, how the last days went, what goes well and what to
 * watch. The bridge picks the lines and their order.
 * ================================================================== */
import { isDay, list, numOr, obj, str, type Obj } from "./attrs";
import type { Tone } from "./parts";

/** The full days since payday: what they could cost and what they did. */
export interface Plan {
  perDay: number;
  days: number;
  planned: number;
  spent: number;
  /** Planned minus spent: negative is over plan. */
  difference: number;
}

export interface PastDay {
  date: string;
  spent: number;
  /** False while the bank hasn't reported the day. */
  known: boolean;
  /** Whether the day stayed within the plan. */
  within: boolean;
}

/** One line: what it is about, its values and the window or page behind it. */
export interface InsightLine {
  kind: string;
  params: Obj;
  opens: string;
}

export interface Insights {
  /** Null on payday itself, and from a bridge that compares with usual. */
  plan: Plan | null;
  /** The last full days since payday, at most seven. */
  days: PastDay[];
  good: InsightLine[];
  watch: InsightLine[];
}

const num = (v: unknown): number => numOr(v, 0);

function plan(v: unknown): Plan | null {
  const p = obj(v);
  if (!p || !num(p.days)) return null;
  return {
    perDay: num(p.per_day),
    days: num(p.days),
    planned: num(p.planned),
    spent: num(p.spent),
    difference: num(p.difference),
  };
}

function pastDay(v: unknown): PastDay | null {
  const d = obj(v);
  if (!d || !isDay(d.date)) return null;
  return {
    date: str(d.date),
    spent: num(d.spent),
    known: d.known !== false,
    within: d.within === true,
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

// Praise for the spending itself, which doesn't go with "over plan".
const PRAISE = ["streak", "month_less"];

/** The insights, or null from a bridge without them. */
export function readInsights(v: unknown): Insights | null {
  const o = obj(v);
  if (!o) return null;
  const since = plan(o.plan);
  const over = !!since && since.difference < 0;
  return {
    plan: since,
    days: list(o.days, pastDay),
    good: list(o.good, line).filter((l) => !over || !PRAISE.includes(l.kind)),
    watch: list(o.watch, line),
  };
}

export type Verdict = "over" | "under" | "on";

export const VERDICT_TONE: Record<Verdict, Tone> = {
  over: "reserved",
  under: "good",
  on: "plain",
};

/** Over or under plan; less than a euro a day either way is on plan. */
export function verdict({ days, difference }: Plan): Verdict {
  if (Math.abs(difference) < days) return "on";
  return difference < 0 ? "over" : "under";
}
