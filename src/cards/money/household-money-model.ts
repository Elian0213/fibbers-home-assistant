/* ================================================================== *
 * household-money-model — the incomes, fixed costs and "only the essentials"
 * moment of fibbers-bridge's `sensor.household_day_budget`, for
 * fibbers-income, fibbers-fixed-costs and the day budget's money tiles.
 * Pure: the attributes in, typed rows and totals out. A malformed item is
 * dropped instead of breaking the card.
 * ================================================================== */
import { daysBetween, parseDay } from "./bank-format";
import { isoDay } from "./model";

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

const numOr = <T>(v: unknown, fallback: T): number | T => {
  const n = v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);

const cents = (n: number): number => Math.round(n * 100) / 100;

/** The pay period the bridge counts in, or null. */
export function readPeriod(attrs: Obj): { start: string; end: string } | null {
  const p = obj(attrs.period);
  if (!p || !isDay(p.start) || !isDay(p.end)) return null;
  return { start: p.start.slice(0, 10), end: p.end.slice(0, 10) };
}

export type IncomeState = "received" | "expected" | "late";

/** One income of this period: in already, still expected, or late. */
export interface IncomeRow {
  person: string;
  /** "salary" or "allowance" (or whatever newer kind the bridge sends). */
  kind: string;
  /** Who pays it, when the bridge says so. */
  payer: string;
  state: IncomeState;
  /** What came in, or what is expected; null when unknown. */
  amount: number | null;
  /** When it came in, or when it is expected. */
  date: string;
  /** Days from today to `date` (negative once past). */
  days: number;
}

export interface Incomes {
  rows: IncomeRow[];
  /** What came in this period. */
  received: number;
  /** What is still expected this period (late ones included). */
  toCome: number;
}

/**
 * The `incomes` of this period. Received when its last payment falls in the
 * period (on or after `period.start`); otherwise late when the bridge says so,
 * else expected on `next_date`. Received first, then by date.
 * @param today — "YYYY-MM-DD"
 */
export function readIncomes(attrs: Obj, today: string): Incomes {
  const period = readPeriod(attrs);
  const rows: IncomeRow[] = [];
  (Array.isArray(attrs.incomes) ? attrs.incomes : []).forEach((v) => {
    const i = obj(v);
    if (!i || !str(i.person)) return;
    const last = isDay(i.last_date) ? i.last_date.slice(0, 10) : null;
    const received = !!last && !!period && last >= period.start;
    const next = isDay(i.next_date) ? i.next_date.slice(0, 10) : null;
    const date = received ? last : next;
    if (!date) return;
    let state: IncomeState = "expected";
    if (received) state = "received";
    else if (i.late === true) state = "late";
    const amount = numOr(received ? i.last_amount : i.amount, null);
    rows.push({
      person: str(i.person),
      kind: str(i.kind) || "salary",
      payer: str(i.payer),
      state,
      amount,
      date,
      days: daysBetween(today, date),
    });
  });
  rows.sort(
    (a, b) =>
      Number(b.state === "received") - Number(a.state === "received") ||
      a.date.localeCompare(b.date),
  );
  const sum = (pick: (r: IncomeRow) => boolean): number =>
    cents(rows.filter(pick).reduce((a, r) => a + (r.amount ?? 0), 0));
  return {
    rows,
    received: sum((r) => r.state === "received"),
    toCome: sum((r) => r.state !== "received"),
  };
}

/** One fixed cost of this period. */
export interface FixedCostRow {
  name: string;
  owner: string | null;
  /** Day of the month it is usually paid. */
  day: number;
  amount: number;
  paid: boolean;
  /** Its expected date in this period ("YYYY-MM-DD"). */
  due: string;
}

export interface FixedCosts {
  /** Open ones by due date first, then the paid ones by due date. */
  rows: FixedCostRow[];
  total: number;
  paidTotal: number;
  openTotal: number;
}

// The `day` of the month that falls on or after `start` (short months clamp).
function dueIn(start: string, day: number): string {
  const s = parseDay(start);
  const at = (y: number, m: number): string => {
    const last = new Date(y, m + 1, 0, 12).getDate();
    return isoDay(new Date(y, m, Math.min(day, last), 12));
  };
  const here = at(s.getFullYear(), s.getMonth());
  return here >= start ? here : at(s.getFullYear(), s.getMonth() + 1);
}

/**
 * The `fixed_costs`, with when each is expected in this period and the
 * totals. Without a period the expected day counts from today.
 * @param today — "YYYY-MM-DD"
 */
export function readFixedCosts(attrs: Obj, today: string): FixedCosts {
  const from = readPeriod(attrs)?.start ?? today;
  const rows: FixedCostRow[] = [];
  (Array.isArray(attrs.fixed_costs) ? attrs.fixed_costs : []).forEach((v) => {
    const c = obj(v);
    const amount = numOr(c?.amount, null);
    if (!c || !str(c.name) || amount == null) return;
    const day = Math.min(31, Math.max(1, Math.round(numOr(c.day, 1))));
    rows.push({
      name: str(c.name),
      owner: str(c.owner) || null,
      day,
      amount: Math.abs(amount),
      paid: c.status === "paid",
      due: dueIn(from, day),
    });
  });
  rows.sort(
    (a, b) => Number(a.paid) - Number(b.paid) || a.due.localeCompare(b.due),
  );
  const sum = (list: FixedCostRow[]): number =>
    cents(list.reduce((a, r) => a + r.amount, 0));
  return {
    rows,
    total: sum(rows),
    paidTotal: sum(rows.filter((r) => r.paid)),
    openTotal: sum(rows.filter((r) => !r.paid)),
  };
}

/** "Until <date>: only the essentials. <person>'s salary arrives in N days." */
export interface EssentialsNotice {
  date: string;
  person: string;
  days: number;
  amount: number | null;
}

/**
 * The notice when there is nothing to spend today and the next income is
 * still ahead; null otherwise.
 * @param today — "YYYY-MM-DD"
 */
export function essentialsNotice(
  attrs: Obj,
  today: string,
): EssentialsNotice | null {
  const t = obj(attrs.today);
  const next = obj(attrs.next_income);
  if (!t || !next || !isDay(next.date)) return null;
  if (numOr(t.budget, 1) > 0) return null;
  const date = next.date.slice(0, 10);
  const days = daysBetween(today, date);
  if (days <= 0) return null;
  return {
    date,
    person: str(next.person),
    days,
    amount: numOr(next.amount, null),
  };
}

/** The sum of the numeric states of `ids`; null when none has one. */
export function sumStates(
  states: Record<string, { state: string } | undefined>,
  ids: string[],
): number | null {
  const values = ids
    .map((id) => Number(states[id]?.state))
    .filter((n) => Number.isFinite(n));
  return values.length ? cents(values.reduce((a, n) => a + n, 0)) : null;
}
