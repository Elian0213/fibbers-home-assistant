/* ================================================================== *
 * savings — reads `sensor.household_savings` (state: the savings balance)
 * into what the goal, plan and Past cards show. Only reading: every amount
 * is the bridge's own.
 * ================================================================== */
import { isDay, list, numOr, obj, str, type Obj } from "./attrs";

export interface Payday {
  date: string;
  person: string;
}

export interface Goal {
  amount: number;
  date: string;
  /** 0 … 100. */
  progressPct: number;
  /** Still to save before the next payday; 0 from a bridge without it. */
  neededThisPeriod: number;
  /** What each payday after this period adds. */
  neededPerPayday: number;
  paydaysLeft: number;
  paydays: Payday[];
  projected: number;
  /** How far the current pace falls short of the goal; 0 when it doesn't. */
  shortfall: number;
}

export interface Savings {
  balance: number;
  /** The average moved to savings per payday, lately. */
  avgPerPayday: number;
  goal: Goal | null;
}

const num = (v: unknown): number => numOr(v, 0);

function payday(v: unknown): Payday | null {
  const p = obj(v);
  return p && isDay(p.date)
    ? { date: str(p.date), person: str(p.person) }
    : null;
}

/** The savings, or null when the balance is not a number. */
export function readSavings(state: string, attrs: Obj): Savings | null {
  const balance = numOr(state, null);
  if (balance == null) return null;
  const amount = numOr(attrs.goal, null);
  return {
    balance,
    avgPerPayday: num(attrs.avg_per_payday),
    goal:
      amount != null && amount > 0 && isDay(attrs.goal_date)
        ? {
            amount,
            date: str(attrs.goal_date),
            progressPct: Math.min(100, Math.max(0, num(attrs.progress_pct))),
            neededThisPeriod: num(attrs.needed_this_period),
            neededPerPayday: num(attrs.needed_per_payday),
            paydaysLeft: num(attrs.paydays_left),
            paydays: list(attrs.paydays_remaining, payday),
            projected: num(attrs.projected_at_goal_date),
            shortfall: num(attrs.shortfall),
          }
        : null,
  };
}
