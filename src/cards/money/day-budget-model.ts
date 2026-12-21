/* ================================================================== *
 * day-budget-model — reads `sensor.household_day_budget`'s attributes into
 * a typed model for fibbers-day-budget: today, tomorrow, the seven days from
 * tomorrow and the previous Monday–Sunday. Amounts are coerced to numbers;
 * a malformed attribute leaves its part out instead of breaking the card.
 * ================================================================== */
import type { SensorMessage, SensorParams } from "./sensor-text";

/** One day ahead: its budget and why it is what it is. */
export interface BudgetDay {
  date: string;
  budget: number;
  note: SensorMessage;
}

/** One day of the previous week: spent against its budget. */
export interface SpentDay {
  date: string;
  spent: number;
  budget: number;
}

export interface DayBudget {
  today: { date: string; budget: number; spent: number; left: number };
  tomorrow: BudgetDay;
  week: { start: string; end: string; total: number; days: BudgetDay[] };
  lastWeek: {
    start: string;
    end: string;
    spent: number;
    budget: number;
    daysOver: number;
    days: SpentDay[];
  } | null;
  explanation: SensorMessage | null;
}

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const str = (v: unknown): string => (typeof v === "string" ? v : "");

const params = (v: unknown): SensorParams => obj(v) ?? {};

function budgetDay(v: unknown): BudgetDay | null {
  const d = obj(v);
  if (!d || !str(d.date)) return null;
  return {
    date: str(d.date),
    budget: num(d.budget),
    note: { key: str(d.note_key) || "normal", params: params(d.note_params) },
  };
}

const list = <T>(v: unknown, read: (x: unknown) => T | null): T[] =>
  Array.isArray(v) ? v.map(read).filter((x): x is T => x != null) : [];

function spentDay(v: unknown): SpentDay | null {
  const d = obj(v);
  if (!d || !str(d.date)) return null;
  return { date: str(d.date), spent: num(d.spent), budget: num(d.budget) };
}

/** The model, or null when today, tomorrow or the week is missing. */
export function readDayBudget(attrs: Obj): DayBudget | null {
  const today = obj(attrs.today);
  const tomorrow = budgetDay(attrs.tomorrow);
  const week = obj(attrs.week_from_tomorrow);
  if (!today || !tomorrow || !week) return null;
  const last = obj(attrs.last_week);
  return {
    today: {
      date: str(today.date),
      budget: num(today.budget),
      spent: num(today.spent),
      left: num(today.left),
    },
    tomorrow,
    week: {
      start: str(week.start),
      end: str(week.end),
      total: num(week.total),
      days: list(week.days, budgetDay),
    },
    lastWeek: last
      ? {
          start: str(last.start),
          end: str(last.end),
          spent: num(last.spent),
          budget: num(last.budget),
          daysOver: num(last.days_over),
          days: list(last.days, spentDay),
        }
      : null,
    explanation: str(attrs.explanation_key)
      ? {
          key: str(attrs.explanation_key),
          params: params(attrs.explanation_params),
        }
      : null,
  };
}

/** A day to watch: nothing to spend, or the bridge calls it tight. */
export const isTight = (d: BudgetDay): boolean =>
  d.budget <= 0 || d.note.key === "tight";

/** How far `spent` went past `budget`; 0 when it didn't. */
export const overBy = (spent: number, budget: number): number =>
  Math.max(0, Math.round((spent - budget) * 100) / 100);
