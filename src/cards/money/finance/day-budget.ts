/* ================================================================== *
 * day-budget — reads `sensor.household_day_budget` into what the Today
 * and Plan cards show: today, the coming days, the pay period, the next
 * income and the bills of the period. Only reading: every amount is the
 * bridge's own. A malformed part is left out instead of breaking a card.
 * ================================================================== */
import type { Message } from "./labels";
import { isDay, list, numOr, obj, str, type Obj } from "./attrs";
import { readCalculation, type Calculation } from "./calculation";

/** One day ahead: what can be spent and why. */
export interface PlanDay {
  date: string;
  budget: number;
  note: Message;
}

export interface Today {
  date: string;
  budget: number;
  spent: number;
  left: number;
}

export interface Period {
  start: string;
  end: string;
  /** Which day of the period today is, from 1. */
  day: number;
  days: number;
}

export interface NextIncome {
  date: string;
  person: string;
  amount: number;
}

/** A salary or allowance and when it is expected next. */
export interface Income {
  person: string;
  kind: "salary" | "allowance";
  /** The allowance's key (zorgtoeslag, …); null for a salary or one set up by hand. */
  name: string | null;
  date: string;
  amount: number;
  late: boolean;
}

export type BillStatus = "paid" | "open" | "late";

export interface Bill {
  name: string;
  owner: string | null;
  date: string;
  amount: number;
  status: BillStatus;
  paidOn: string | null;
  daysLate: number;
  /** Paid in the housing category; from fibbers-bridge 0.13.0 and up. */
  rent: boolean;
}

export interface BillTotals {
  paid: { count: number; total: number };
  open: { count: number; total: number };
  late: { count: number; total: number };
  /** What has to stay on the accounts for the bills still to come. */
  toKeep: number;
}

/** Where the money goes until the period ends. */
export interface PeriodFlow {
  until: string;
  bills: number;
  toSavings: number;
  free: number;
}

/** A normal pay period, line by line. */
export interface NormalPeriod {
  start: string;
  income: number;
  bills: number;
  toSavings: number;
  free: number;
}

/** What a day usually costs, when the budget is far below it. */
export interface BelowUsual {
  perDay: number;
  /** The day the free money runs out at that pace. */
  lastsUntil: string;
}

export interface DayBudget {
  today: Today;
  /** Today first, then the days from tomorrow. */
  days: PlanDay[];
  explanation: Message | null;
  period: Period | null;
  nextIncome: NextIncome | null;
  incomes: Income[];
  bills: Bill[];
  billTotals: BillTotals | null;
  /** From fibbers-bridge 0.11.0 and up; null before. */
  flow: PeriodFlow | null;
  nextPeriod: NormalPeriod | null;
  /** From fibbers-bridge 0.12.0 and up; null before, or when it isn't. */
  belowUsual: BelowUsual | null;
  /** The sum behind the budget, from fibbers-bridge 0.13.0 and up. */
  calculation: Calculation | null;
}

// A missing amount is none.
const num = (v: unknown): number => numOr(v, 0);

const params = (v: unknown): Record<string, unknown> => obj(v) ?? {};

function planDay(v: unknown): PlanDay | null {
  const d = obj(v);
  if (!d || !isDay(d.date)) return null;
  return {
    date: str(d.date),
    budget: num(d.budget),
    note: { key: str(d.note_key) || "normal", params: params(d.note_params) },
  };
}

function period(v: unknown): Period | null {
  const p = obj(v);
  if (!p || !isDay(p.start) || !isDay(p.end)) return null;
  return {
    start: str(p.start),
    end: str(p.end),
    day: num(p.day_index),
    days: num(p.days_total),
  };
}

function nextIncome(v: unknown): NextIncome | null {
  const n = obj(v);
  if (!n || !isDay(n.date)) return null;
  return { date: str(n.date), person: str(n.person), amount: num(n.amount) };
}

function income(v: unknown): Income | null {
  const i = obj(v);
  if (!i || !isDay(i.next_date)) return null;
  return {
    person: str(i.person),
    kind: i.kind === "allowance" ? "allowance" : "salary",
    name: str(i.name) || null,
    date: str(i.next_date),
    amount: num(i.amount),
    late: i.late === true,
  };
}

const STATUSES: BillStatus[] = ["paid", "open", "late"];

function bill(v: unknown): Bill | null {
  const b = obj(v);
  if (!b || !str(b.name) || !isDay(b.due_date)) return null;
  const status = STATUSES.find((s) => s === b.status) ?? "open";
  return {
    name: str(b.name),
    owner: str(b.owner) || null,
    date: str(b.due_date),
    amount: num(b.amount),
    status,
    paidOn: isDay(b.paid_on) ? b.paid_on : null,
    daysLate: num(b.days_late),
    rent: b.rent === true,
  };
}

function billTotals(v: unknown): BillTotals | null {
  const s = obj(v);
  if (!s) return null;
  const part = (x: unknown) => ({
    count: num(obj(x)?.count),
    total: num(obj(x)?.total),
  });
  return {
    paid: part(s.paid),
    open: part(s.open),
    late: part(s.late),
    toKeep: num(s.to_keep),
  };
}

function periodFlow(v: unknown): PeriodFlow | null {
  const f = obj(v);
  if (!f || !isDay(f.until)) return null;
  return {
    until: str(f.until),
    bills: num(f.bills),
    toSavings: num(f.to_savings),
    free: num(f.free),
  };
}

function normalPeriod(v: unknown): NormalPeriod | null {
  const p = obj(v);
  if (!p || !isDay(p.start)) return null;
  return {
    start: str(p.start),
    income: num(p.income),
    bills: num(p.bills),
    toSavings: num(p.to_savings),
    free: num(p.free),
  };
}

function belowUsual(attrs: Obj): BelowUsual | null {
  return attrs.below_usual === true && isDay(attrs.lasts_until)
    ? { perDay: num(attrs.usual_per_day), lastsUntil: str(attrs.lasts_until) }
    : null;
}

/** The day budget, or null when today or the coming week is missing. */
export function readDayBudget(attrs: Obj): DayBudget | null {
  const today = obj(attrs.today);
  const week = obj(attrs.week_from_tomorrow);
  if (!today || !isDay(today.date) || !week) return null;
  const t: Today = {
    date: str(today.date),
    budget: num(today.budget),
    spent: num(today.spent),
    left: num(today.left),
  };
  return {
    today: t,
    days: [
      { date: t.date, budget: t.left, note: { key: "today" } },
      ...list(week.days, planDay),
    ],
    explanation: str(attrs.explanation_key)
      ? {
          key: str(attrs.explanation_key),
          params: params(attrs.explanation_params),
        }
      : null,
    period: period(attrs.period),
    nextIncome: nextIncome(attrs.next_income),
    incomes: list(attrs.incomes, income).sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
    bills: list(attrs.fixed_costs_due, bill),
    billTotals: billTotals(attrs.fixed_costs_summary),
    flow: periodFlow(attrs.period_flow),
    nextPeriod: normalPeriod(attrs.next_period),
    belowUsual: belowUsual(attrs),
    calculation: readCalculation(attrs.calculation),
  };
}

/** A day to watch: nothing to spend, or the bridge calls it tight. */
export const isTight = (d: PlanDay): boolean =>
  d.budget <= 0 || d.note.key === "tight";

/** The bills due on `date`. */
export const billsOn = (bills: Bill[], date: string): Bill[] =>
  bills.filter((b) => b.date === date);

/** The bills dialog's tabs. */
export const BILL_FILTERS = ["to_pay", "paid", "all"] as const;
export type BillFilter = (typeof BILL_FILTERS)[number];

const BILL_ORDER: BillStatus[] = ["late", "open", "paid"];

/** The bills a tab shows: late ones first, then by date. */
export const billsFor = (bills: Bill[], filter: BillFilter): Bill[] =>
  bills
    .filter(
      (b) => filter === "all" || (filter === "paid") === (b.status === "paid"),
    )
    .sort(
      (a, b) =>
        BILL_ORDER.indexOf(a.status) - BILL_ORDER.indexOf(b.status) ||
        a.date.localeCompare(b.date),
    );

/**
 * A bill whose day has passed without a payment seen. The bridge waits a
 * few days before it calls one late, as a payment can take that long to
 * show; until then it is open, and worth a look.
 */
export const notSeen = (b: Bill, today: string): boolean =>
  b.status === "open" && b.date < today;
