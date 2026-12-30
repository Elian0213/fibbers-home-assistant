/* Reads `sensor.household_savings` (state: the savings balance) into what the goal, plan
 * and Past cards show, and finds the money moved into and out of savings among the
 * payments. */
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import type { SavingsAccount, TxPageResult, WhatIf } from "../bank-api";

import { isDay, list, numOr, obj, str, type Obj } from "./attrs";
import type { DialogSpec } from "./dialog";
import { euros } from "./format";
import { newestFirst } from "./payments";

interface Payday {
  date: string;
  person: string;
}

const STATUSES = ["on_track", "almost", "behind"] as const;

/** What spending at the pace so far leads to. */
interface Pace extends WhatIf {
  /** Since when: the last payday, or the pay period before it. */
  since: "payday" | "last_period";
}

/** Where the savings end on the goal date. */
export interface Outlook {
  status: (typeof STATUSES)[number];
  /** What to spend a day; it agrees with today's budget. */
  keepTo: WhatIf | null;
  /** Null until there is a pace to go by. */
  pace: Pace | null;
  /** Spending as on a usual day. */
  usual: WhatIf | null;
  /** Keeping to the plan. */
  plan: WhatIf | null;
  /** Null when too little is known, and with an older bridge. */
  habits: Habits | null;
}

/** What was saved in one pay period, less what was taken out. */
export interface SavedPeriod {
  start: string;
  saved: number;
  /** Still running. */
  partial: boolean;
}

/** What was really saved per pay period, and when that reaches the goal. */
export interface Habits {
  perPayday: number;
  /** Null when it never does. */
  reachedOn: string | null;
  /** In how many `of` the periods the plan's amount was saved. */
  made: number;
  of: number;
  /** Oldest first, the running one last. */
  periods: SavedPeriod[];
}

export interface Goal {
  amount: number;
  date: string;
  /** 0 … 100. */
  progressPct: number;
  /** What each payday after this period adds when they all add the same. */
  neededPerPayday: number;
  /** What the next payday adds. */
  nextPayday: number;
  paydaysLeft: number;
  paydays: Payday[];
  outlook: Outlook | null;
}

/** One line of the savings plan. */
export interface PlannedMove {
  date: string;
  amount: number;
  /** Taken out again in the same period. */
  takenOut: number;
  done: boolean;
  /** The payday has an amount of its own, not the share. */
  chosen: boolean;
  /** What that amount is above what the period has. */
  short: number;
  /** The savings once it is moved. */
  after: number;
}

export interface Savings {
  balance: number;
  /** Worked out from transfers, as the bank isn't read for it. */
  fromTransfers: boolean;
  /** The average moved to savings per payday, lately. */
  avgPerPayday: number;
  goal: Goal | null;
  /** Every transfer to the goal; empty without one. */
  plan: PlannedMove[];
}

const num = (v: unknown): number => numOr(v, 0);

function payday(v: unknown): Payday | null {
  const p = obj(v);
  return p && isDay(p.date)
    ? { date: str(p.date), person: str(p.person) }
    : null;
}

function plannedMove(v: unknown): PlannedMove | null {
  const m = obj(v);
  if (!m || !isDay(m.date)) return null;
  return {
    date: str(m.date),
    amount: num(m.amount),
    takenOut: num(m.taken_out),
    done: m.done === true,
    chosen: m.chosen === true,
    short: num(m.short),
    after: num(m.after),
  };
}

function whatIf(v: unknown): WhatIf | null {
  const w = obj(v);
  return (
    w && {
      per_day: num(w.per_day),
      projected: num(w.projected),
      difference: num(w.difference),
    }
  );
}

function pace(v: unknown): Pace | null {
  const w = whatIf(v);
  const since = obj(v)?.since === "last_period" ? "last_period" : "payday";
  return w && { ...w, since };
}

function savedPeriod(v: unknown): SavedPeriod | null {
  const p = obj(v);
  return p && isDay(p.start)
    ? {
        start: str(p.start),
        saved: num(p.saved),
        partial: p.partial === true,
      }
    : null;
}

function habits(v: unknown): Habits | null {
  const h = obj(v);
  return (
    h && {
      perPayday: num(h.per_payday),
      reachedOn: isDay(h.reached_on) ? str(h.reached_on) : null,
      made: num(h.made),
      of: num(h.of),
      periods: list(h.periods, savedPeriod),
    }
  );
}

function outlook(v: unknown): Outlook | null {
  const o = obj(v);
  const status = STATUSES.find((s) => s === o?.status);
  if (!o || !status) return null;
  return {
    status,
    keepTo: whatIf(o.keep_to),
    pace: pace(o.pace),
    usual: whatIf(o.usual),
    plan: whatIf(o.plan),
    habits: habits(o.habits),
  };
}

/** A transfer to do. */
export interface NextMove {
  date: string;
  amount: number;
  to: "savings" | "account";
  /** The account it goes to; empty for savings. */
  account: string;
  /** The account set aside for fixed costs it comes from; empty for any other. */
  from: string;
}

function nextMove(v: unknown): NextMove | null {
  const m = obj(v);
  if (!m || !isDay(m.date) || (m.to !== "savings" && m.to !== "account"))
    return null;
  return {
    date: str(m.date),
    amount: num(m.amount),
    to: m.to,
    account: str(m.account),
    from: str(m.from),
  };
}

/** The next transfers, soonest first. */
export const readMoves = (attrs: Obj): NextMove[] =>
  list(attrs.moves, nextMove);

/** Whether an outcome ends on the goal, or above it, in whole euros. */
export const reachesGoal = ({ difference }: WhatIf): boolean =>
  Math.round(difference) >= 0;

/** The savings, or null when the balance is not a number. */
export function readSavings(state: string, attrs: Obj): Savings | null {
  const balance = numOr(state, null);
  if (balance == null) return null;
  const amount = numOr(attrs.goal, null);
  return {
    balance,
    fromTransfers: attrs.balance_source === "transfers",
    avgPerPayday: num(attrs.avg_per_payday),
    plan: list(attrs.plan, plannedMove),
    goal:
      amount != null && amount > 0 && isDay(attrs.goal_date)
        ? {
            amount,
            date: str(attrs.goal_date),
            progressPct: Math.min(100, Math.max(0, num(attrs.progress_pct))),
            neededPerPayday: num(attrs.needed_per_payday),
            nextPayday: num(attrs.next_payday_amount),
            paydaysLeft: num(attrs.paydays_left),
            paydays: list(attrs.paydays_remaining, payday),
            outlook: outlook(attrs.outlook),
          }
        : null,
  };
}

/** How much of the goal is saved, in whole percents; 100 only once it's all there. */
export const goalPercent = (balance: number, goal: number): number =>
  balance >= goal ? 100 : Math.max(0, Math.floor((100 * balance) / goal));

/** "€500 short of the goal": how far an outcome ends from it. */
export function goalDifference(hl: unknown, difference: number): string {
  const whole = Math.round(difference);
  if (!whole) return t(hl, "money.whatif.exact");
  return t(hl, `money.whatif.${whole > 0 ? "above" : "short"}`, {
    amount: euros(hl, Math.abs(whole)),
  });
}

// ---- money into and out of savings ----------------------------------------

/** One payment into (positive) or out of savings. */
export interface SavingsMove {
  id: string;
  date: string;
  amount: number;
  /** Where it came from or went to. */
  other: string;
  savings: string;
}

export interface SavingsMonth {
  /** "YYYY-MM". */
  month: string;
  in: number;
  out: number;
  /** What went in, minus what came out. */
  kept: number;
  /** How often something was taken out. */
  timesOut: number;
}

/**
 * The accounts the savings balance and its months count: the linked ones
 * and the goal's (`goal`, its key). Others the household has are left out.
 */
export const countedSavings = (
  accounts: SavingsAccount[],
  goal: string | undefined,
): SavingsAccount[] => accounts.filter((a) => a.linked || a.id === goal);

/**
 * The moves on `counted` in the accounts' payments, newest first. A linked
 * savings account has payments of its own; another is only seen in the
 * transfers to it. When a page has more, months it doesn't cover in full are
 * left out, so every month's total is right.
 */
export function savingsMoves(
  pages: TxPageResult[],
  counted: SavingsAccount[],
): SavingsMove[] {
  const linked = new Set(counted.filter((a) => a.linked).map((a) => a.name));
  const seen = new Set(counted.filter((a) => !a.linked).map((a) => a.name));
  const cut = pages
    .filter((p) => p.has_more)
    .map((p) => p.transactions.at(-1)?.date.slice(0, 7) ?? "")
    .reduce((a, b) => (a > b ? a : b), "");
  return newestFirst(pages.map((p) => p.transactions)).flatMap((tx) => {
    if (cut && tx.date.slice(0, 7) <= cut) return [];
    const { id, date } = tx;
    if (linked.has(tx.account))
      return [
        {
          id,
          date,
          amount: tx.amount,
          other: tx.counterparty || tx.title,
          savings: tx.account,
        },
      ];
    if (tx.kind === "transfer" && seen.has(tx.transfer_account ?? ""))
      return [
        {
          id,
          date,
          amount: -tx.amount,
          other: tx.account,
          savings: tx.transfer_account ?? "",
        },
      ];
    return [];
  });
}

const total = (moves: SavingsMove[]): number =>
  moves.reduce((sum, m) => sum + m.amount, 0);

/** The moves per month with their totals, in the order of the moves. */
export function savingsByMonth(
  moves: SavingsMove[],
): (SavingsMonth & { moves: SavingsMove[] })[] {
  const months = new Map<string, SavingsMove[]>();
  moves.forEach((m) => {
    const month = m.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), m]);
  });
  return [...months].map(([month, ofMonth]) => {
    const taken = ofMonth.filter((m) => m.amount < 0);
    const out = Math.abs(total(taken));
    const kept = total(ofMonth);
    return {
      month,
      in: kept + out,
      out,
      kept,
      timesOut: taken.length,
      moves: ofMonth,
    };
  });
}

/** The savings sensor's `months` that had a move, newest first. */
export const savingsTotals = (raw: unknown): SavingsMonth[] =>
  list(raw, (v) => {
    const m = obj(v);
    if (!m || !/^\d{4}-\d{2}$/.test(str(m.month))) return null;
    const [into, out] = [num(m.in), num(m.out)];
    if (!into && !out) return null;
    return {
      month: str(m.month),
      in: into,
      out,
      kept: into - out,
      timesOut: num(m.times_out),
    };
  }).reverse();

/** The savings window. */
export const savingsDialog = (
  hass: HomeAssistant | undefined,
  entity = "sensor.household_savings",
): DialogSpec => ({
  title: t(hass, "money.savings_window.title"),
  params: { entity },
});
