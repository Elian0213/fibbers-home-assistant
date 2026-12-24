/* ================================================================== *
 * day-budget — reads `sensor.household_day_budget` into what the Today
 * and Plan cards show: today, the coming days, the pay period, the next
 * income and the bills of the period. Only reading: every amount is the
 * bridge's own. A malformed part is left out instead of breaking a card.
 * ================================================================== */
import { addDays, daysBetween } from "../bank-format";
import type { Message } from "./labels";
import { isDay, list, numOr, obj, str, type Obj } from "./attrs";
import { readCalculation, type Calculation } from "./calculation";
import { readInsights, type Insights } from "./insights";
import type { Tone } from "./parts";

/** One day ahead: what can be spent and why. */
export interface PlanDay {
  date: string;
  budget: number;
  note: Message;
  holiday: string | null;
}

export interface Today {
  date: string;
  budget: number;
  spent: number;
  left: number;
}

/** The last day every bank reported in full. */
export interface Reported {
  until: string;
  /** Whether that is the day before today. */
  yesterday: boolean;
}

/** What yesterday cost, and what it could. */
export interface Yesterday {
  spent: number;
  budget: number | null;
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
  /** False once it is in for this date. */
  expected: boolean;
}

export const BILL_GROUPS = ["rent", "bank_fees"] as const;
export type BillGroup = (typeof BILL_GROUPS)[number];

export type BillStatus = "paid" | "open" | "late";

/** An amount that is ready, and whether that is all of the bill. */
export interface Ready {
  amount: number;
  all: boolean;
}

/** What the account set aside for fixed costs has for a bill. */
export interface SetAside {
  account: string;
  own: Ready;
  /** For the unpaid bills of its group together, and how many those are. */
  group: Ready;
  groupCount: number;
}

export interface Bill {
  name: string;
  owner: string | null;
  date: string;
  amount: number;
  status: BillStatus;
  paidOn: string | null;
  daysLate: number;
  /** Paid in the housing category. */
  rent: boolean;
  /** Bills shown as one; null for one on its own. */
  group: BillGroup | null;
  /** What is ready for it in the account set aside; null when nothing is. */
  setAside: SetAside | null;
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
  /** Today included. */
  days: number;
}

/** A normal pay period, line by line. */
export interface NormalPeriod {
  start: string;
  income: number;
  bills: number;
  toSavings: number;
  free: number;
  perDay: number | null;
}

/** What is still to move to savings this period, and what can be chosen. */
export interface Saving {
  amount: number;
  calculated: number;
  /** Moved to savings this period so far. */
  saved: number;
  /** When the rest can be moved. */
  date: string;
  /** The entities that keep the choice, or go back to the calculated amount. */
  number: string;
  reset: string;
}

/** What a day usually costs, when the budget is far below it. */
export interface BelowUsual {
  perDay: number;
  /** The last day with money at that pace. */
  lastsUntil: string;
}

/** Paid, but not on a statement yet. */
export interface Unbooked {
  total: number;
  /** Per balance sensor. */
  accounts: { entity: string; amount: number }[];
}

export interface DayBudget {
  today: Today;
  /** Null when there is none, or it isn't known. */
  unbooked: Unbooked | null;
  /** Null while a bank isn't loaded. */
  reported: Reported | null;
  yesterday: Yesterday | null;
  /** Today first, then the days from tomorrow. */
  days: PlanDay[];
  explanation: Message | null;
  period: Period | null;
  nextIncome: NextIncome | null;
  incomes: Income[];
  bills: Bill[];
  billTotals: BillTotals | null;
  /** The money until payday, and a normal period; null when unknown. */
  flow: PeriodFlow | null;
  nextPeriod: NormalPeriod | null;
  /** Null when the budget isn't far below usual. */
  belowUsual: BelowUsual | null;
  /** What a day usually costs, bills apart. */
  usualPerDay: number | null;
  saving: Saving | null;
  /** Whether an income that may be the salary waits for an answer. */
  incomeCheck: boolean;
  insights: Insights | null;
  /** The sum behind the budget; null while no income is known. */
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
    holiday: str(d.holiday) || null,
  };
}

const reported = (until: unknown, today: string): Reported | null =>
  isDay(until) ? { until, yesterday: until === addDays(today, -1) } : null;

/** What is paid and not booked; also for a card that shows only that. */
export function readUnbooked(v: unknown): Unbooked | null {
  const u = obj(v);
  const total = num(u?.total);
  if (!u || total <= 0) return null;
  return {
    total,
    accounts: list(u.accounts, (one) => {
      const a = obj(one);
      return a && str(a.entity)
        ? { entity: str(a.entity), amount: num(a.amount) }
        : null;
    }),
  };
}

function yesterday(v: unknown): Yesterday | null {
  const y = obj(v);
  return y && { spent: num(y.spent), budget: numOr(y.budget, null) };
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
    expected: i.expected !== false,
  };
}

const STATUSES: BillStatus[] = ["paid", "open", "late"];

function setAside(v: unknown): SetAside | null {
  const s = obj(v);
  if (!s || !str(s.account)) return null;
  return {
    account: str(s.account),
    own: { amount: num(s.amount), all: s.all === true },
    group: { amount: num(s.group_amount), all: s.group_all === true },
    groupCount: num(s.group_count),
  };
}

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
    group: BILL_GROUPS.find((g) => g === b.group) ?? null,
    setAside: setAside(b.set_aside),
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
    days: num(f.days),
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
    perDay: numOr(p.per_day, null),
  };
}

function belowUsual(attrs: Obj): BelowUsual | null {
  return attrs.below_usual === true && isDay(attrs.lasts_until)
    ? { perDay: num(attrs.usual_per_day), lastsUntil: str(attrs.lasts_until) }
    : null;
}

function saving(v: unknown): Saving | null {
  const s = obj(v);
  if (!s || !isDay(s.date)) return null;
  return {
    amount: num(s.amount),
    calculated: num(s.calculated),
    saved: num(s.saved),
    date: str(s.date),
    number: str(s.number),
    reset: str(s.reset),
  };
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
    unbooked: readUnbooked(attrs.unbooked),
    reported: reported(attrs.reported_until, t.date),
    yesterday: yesterday(attrs.yesterday),
    days: [
      {
        date: t.date,
        budget: t.left,
        note: { key: "today" },
        holiday: str(today.holiday) || null,
      },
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
    usualPerDay: numOr(attrs.usual_per_day, null),
    saving: saving(attrs.saving),
    incomeCheck: !!obj(attrs.income_check),
    insights: readInsights(attrs.insights),
    calculation: readCalculation(attrs.calculation),
  };
}

/** The next salary to come, when someone else is paid before payday. */
export function salaryBefore({
  today,
  incomes,
  period: current,
}: DayBudget): { person: string; days: number } | null {
  // The period ends the day before payday.
  const next = incomes.find(
    (i) =>
      i.kind === "salary" &&
      i.expected &&
      i.date > today.date &&
      i.date <= (current?.end ?? ""),
  );
  return next
    ? { person: next.person, days: daysBetween(today.date, next.date) }
    : null;
}

/** An amount in days of today's budget, rounded up; 0 without a budget. */
export const daysOfBudget = (amount: number, budget: number): number =>
  budget > 0
    ? Math.ceil(Math.round(amount * 100) / Math.round(budget * 100))
    : 0;

// Under this part of a usual day a budget needs attention.
const LOW = 0.6;

/**
 * How a day's budget is: red without one or once it is overspent (`left`
 * below zero), amber when it is far below a `usual` day, green otherwise.
 */
export function budgetTone(
  budget: number,
  usual: number | null,
  left = budget,
): Tone {
  if (budget <= 0 || left < 0) return "over";
  return usual && budget < LOW * usual ? "reserved" : "good";
}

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
