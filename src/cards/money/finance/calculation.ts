/* ================================================================== *
 * calculation — reads the day budget's `calculation`: the sum behind the
 * amount per day, from fibbers-bridge 0.13.0 and up. The bridge adds up;
 * nothing here does.
 * ================================================================== */
import { isDay, list, numOr, obj, str } from "./attrs";

/** One line of the sum. Amounts are signed: money out is negative. */
export interface CalcLine {
  key: string;
  section: "in" | "out";
  person: string | null;
  /** An allowance's key. */
  name: string | null;
  amount: number;
  done: number;
  expected: number;
  /** The last payment, and the next one. */
  doneOn: string | null;
  expectedOn: string | null;
  late: boolean;
}

/** Days that share one budget. */
export interface CalcPart {
  start: string;
  end: string;
  days: number;
  perDay: number;
  /** The income that raises the part after this one. */
  income: { date: string; person: string } | null;
}

export interface Calculation {
  since: string;
  payday: { date: string; person: string };
  lines: CalcLine[];
  totalIn: number;
  remaining: number;
  parts: CalcPart[];
}

const day = (v: unknown): string | null => (isDay(v) ? v : null);

const num = (v: unknown): number => numOr(v, 0);

function line(v: unknown): CalcLine | null {
  const l = obj(v);
  if (!l || !str(l.key)) return null;
  return {
    key: str(l.key),
    section: l.section === "out" ? "out" : "in",
    person: str(l.person) || null,
    name: str(l.name) || null,
    amount: num(l.amount),
    done: num(l.done),
    expected: num(l.expected),
    doneOn: day(l.done_on),
    expectedOn: day(l.expected_on),
    late: l.late === true,
  };
}

function part(v: unknown): CalcPart | null {
  const p = obj(v);
  if (!p || !isDay(p.start) || !isDay(p.end)) return null;
  const income = obj(p.income);
  return {
    start: str(p.start),
    end: str(p.end),
    days: num(p.days),
    perDay: num(p.per_day),
    income:
      income && isDay(income.date)
        ? { date: str(income.date), person: str(income.person) }
        : null,
  };
}

/** The sum, or null from a bridge without one. */
export function readCalculation(v: unknown): Calculation | null {
  const c = obj(v);
  const payday = obj(c?.next_payday);
  const lines = list(c?.lines, line);
  const parts = list(c?.parts, part);
  if (!c || !isDay(c.since) || !isDay(payday?.date)) return null;
  if (!lines.length || !parts.length) return null;
  return {
    since: str(c.since),
    payday: { date: str(payday?.date), person: str(payday?.person) },
    lines,
    totalIn: num(c.total_in),
    remaining: num(c.remaining),
    parts,
  };
}
