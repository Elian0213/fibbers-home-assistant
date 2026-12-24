/* ================================================================== *
 * calculation — reads the day budget's `calculation`: the sum behind the
 * amount per day. The bridge adds up; here only lines and days that belong
 * together become one.
 * ================================================================== */
import { isDay, list, numOr, obj, str } from "./attrs";

/** One line of the sum. Amounts are signed: money out is negative. */
export interface CalcLine {
  key: string;
  section: "in" | "out";
  person: string | null;
  /** An allowance's key, or what the account set aside is called. */
  name: string | null;
  /** What that account is set aside for. */
  purpose: "rent" | "fixed_costs" | null;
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
  /** Negative: what goes out. */
  totalOut: number;
  remaining: number;
  parts: CalcPart[];
}

const day = (v: unknown): string | null => (isDay(v) ? v : null);

const PURPOSES = ["rent", "fixed_costs"] as const;

const num = (v: unknown): number => numOr(v, 0);

function line(v: unknown): CalcLine | null {
  const l = obj(v);
  if (!l || !str(l.key)) return null;
  return {
    key: str(l.key),
    section: l.section === "out" ? "out" : "in",
    person: str(l.person) || null,
    name: str(l.name) || null,
    purpose: PURPOSES.find((p) => p === l.for) ?? null,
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

const inCents = (n: number): number => Math.round(n * 100);

/** Parts after each other with the same amount a day, to the cent, as one. */
export const joinParts = <P extends { start: string; days: number }>(
  parts: P[],
  perDay: (part: P) => number,
): P[] =>
  parts.reduce<P[]>((joined, p) => {
    const last = joined.at(-1);
    return last && inCents(perDay(last)) === inCents(perDay(p))
      ? [
          ...joined.slice(0, -1),
          { ...p, start: last.start, days: last.days + p.days },
        ]
      : [...joined, p];
  }, []);

/** The sum, or null while no income is known. */
export function readCalculation(v: unknown): Calculation | null {
  const c = obj(v);
  const payday = obj(c?.next_payday);
  const lines = list(c?.lines, line);
  const parts = joinParts(list(c?.parts, part), (p) => p.perDay);
  if (!c || !isDay(c.since) || !isDay(payday?.date)) return null;
  if (!lines.length || !parts.length) return null;
  return {
    since: str(c.since),
    payday: { date: str(payday?.date), person: str(payday?.person) },
    lines,
    totalIn: num(c.total_in),
    totalOut: num(c.total_out),
    remaining: num(c.remaining),
    parts,
  };
}

/** A line of the sum as the window shows it: one or more of the bridge's. */
export interface SumLine extends CalcLine {
  parts: CalcLine[];
}

// Shown as one line, "Other".
const OTHER = ["other_income", "opening"];

function groupOf(l: CalcLine, i: number): string {
  if (OTHER.includes(l.key)) return "other";
  return l.key === "allowance" ? `allowance ${l.name}` : String(i);
}

const earliest = (a: string | null, b: string | null): string | null =>
  a && b && b < a ? b : (a ?? b);
const latest = (a: string | null, b: string | null): string | null =>
  a && b && b > a ? b : (a ?? b);

const join = (a: SumLine, b: CalcLine): SumLine => ({
  ...a,
  person: null,
  amount: a.amount + b.amount,
  done: a.done + b.done,
  expected: a.expected + b.expected,
  doneOn: latest(a.doneOn, b.doneOn),
  expectedOn: earliest(a.expectedOn, b.expectedOn),
  late: a.late || b.late,
  parts: [...a.parts, b],
});

/**
 * The lines of a section, with the allowances of one kind together, and
 * other income with what was on the accounts as "other".
 */
export function sumLines(
  { lines }: Calculation,
  section: CalcLine["section"],
): SumLine[] {
  const rows = new Map<string, SumLine>();
  lines.forEach((l, i) => {
    if (l.section !== section) return;
    const group = groupOf(l, i);
    const seen = rows.get(group);
    const key = group === "other" ? group : l.key;
    rows.set(group, seen ? join(seen, l) : { ...l, key, parts: [l] });
  });
  return [...rows.values()];
}
