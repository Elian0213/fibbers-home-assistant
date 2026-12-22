/* ================================================================== *
 * savings — reads `sensor.household_savings` (state: the savings balance)
 * into what the goal, plan and Past cards show, and finds the money moved
 * into and out of savings among the payments.
 * ================================================================== */
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import type { SavingsAccount, TxPageResult } from "../bank-api";

import { isDay, list, numOr, obj, str, type Obj } from "./attrs";
import type { DialogSpec } from "./dialog";
import { exactEuros } from "./format";
import { newestFirst } from "./payments";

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

/** One line of the savings plan. */
export interface PlannedMove {
  date: string;
  amount: number;
  done: boolean;
  /** The savings once it is moved. */
  after: number;
}

export interface Savings {
  balance: number;
  /** The average moved to savings per payday, lately. */
  avgPerPayday: number;
  goal: Goal | null;
  /** Every transfer to the goal; empty from a bridge without it. */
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
    done: m.done === true,
    after: num(m.after),
  };
}

/** The savings, or null when the balance is not a number. */
export function readSavings(state: string, attrs: Obj): Savings | null {
  const balance = numOr(state, null);
  if (balance == null) return null;
  const amount = numOr(attrs.goal, null);
  return {
    balance,
    avgPerPayday: num(attrs.avg_per_payday),
    plan: list(attrs.plan, plannedMove),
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

// ---- money into and out of savings ----------------------------------------

/** One payment into (positive) or out of savings. */
export interface SavingsMove {
  id: string;
  date: string;
  amount: number;
  /** Where it came from or went to. */
  other: string;
  /** The savings account. */
  savings: string;
}

export interface SavingsMonth {
  /** "YYYY-MM". */
  month: string;
  /** What went in, minus what came out. */
  net: number;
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

/** The moves per month with their total, in the order of the moves. */
export function savingsByMonth(
  moves: SavingsMove[],
): (SavingsMonth & { moves: SavingsMove[] })[] {
  const months = new Map<string, SavingsMove[]>();
  moves.forEach((m) => {
    const month = m.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), m]);
  });
  return [...months].map(([month, ofMonth]) => ({
    month,
    net: ofMonth.reduce((sum, m) => sum + m.amount, 0),
    moves: ofMonth,
  }));
}

/** The savings sensor's `months` that had a move, newest first. */
export const savingsTotals = (raw: unknown): SavingsMonth[] =>
  list(raw, (v) => {
    const m = obj(v);
    if (!m || !/^\d{4}-\d{2}$/.test(str(m.month))) return null;
    const [into, out] = [num(m.in), num(m.out)];
    return into || out ? { month: str(m.month), net: into - out } : null;
  }).reverse();

/** The savings window; its title has the balance once that is known. */
export function savingsDialog(
  hass: HomeAssistant | undefined,
  entity = "sensor.household_savings",
): DialogSpec {
  const balance = numOr(hass?.states[entity]?.state, null);
  return {
    title:
      balance == null
        ? t(hass, "money.accounts.savings")
        : t(hass, "money.moves.dialog_title", {
            amount: exactEuros(hass, balance),
          }),
    params: { entity },
  };
}
