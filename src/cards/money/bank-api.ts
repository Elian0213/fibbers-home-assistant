/* ================================================================== *
 * bank-api — a typed client for fibbers-bridge's websocket commands
 * (`fibbers_bridge/<command>`; the `bank_*` ones and the writes are admin
 * only). Cards run them through finance/store.ts, which caches and shares
 * the results.
 *
 * All wire types live in this file so a contract change is one edit.
 * ================================================================== */
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

// ---- wire types -----------------------------------------------------------

export type BankKind =
  "spend" | "refund" | "own" | "savings" | "salary" | "extra_income";

export type BankDimension =
  | "day"
  | "week"
  | "month"
  | "period"
  | "category"
  | "shop"
  | "store"
  | "account"
  | "kind";

/** Dates are "YYYY-MM-DD". `period: 0` is the running pay period, -1 the one before. */
export type BankRange =
  | { start: string; end: string }
  | { period: number }
  | { days: number }
  | { months: number };

interface WithEntry {
  /** One bank config entry; the bridge picks the first when omitted. */
  entry_id?: string;
}

export interface BankQueryRequest extends WithEntry {
  range?: BankRange;
  kinds?: BankKind[];
  categories?: string[];
  exclude_categories?: string[];
  accounts?: string[];
  search?: string;
  /** Up to two dimensions. */
  group_by?: BankDimension[];
  order?: "total" | "key";
  limit?: number;
}

export interface BankQueryRow {
  /** One value per grouped dimension: week = ISO Monday, month = "YYYY-MM", period = start date. */
  key: Partial<Record<BankDimension, string>>;
  /** Spend positive, refunds negative, income kinds signed. */
  total: number;
  count: number;
}

export interface BankQueryResult {
  range: { start: string; end: string };
  total: number;
  count: number;
  rows: BankQueryRow[];
}

export interface BankBudgetRequest extends WithEntry {
  goal_amount?: number;
  goal_date?: string;
  /** What-if daily budgets to project: up to 200, or 10 before bridge 0.9.1. */
  per_day?: number[];
}

export interface BankPeriodInfo {
  start: string;
  next_payday: string;
  days: number;
  day: number;
  days_left: number;
  late: boolean;
  override: boolean;
  from_salary: boolean;
}

export interface BankGoal {
  balance: number;
  goal: number;
  goal_date: string;
  progress_pct: number;
  needed_per_payday: number;
  paydays_left: number;
  projected_at_current_pace: number;
  difference: number;
  variable_room: number;
  base_at_goal: number;
  days_left: number;
  pace_per_day: number | null;
  avg_per_day_6p: number | null;
  daily_budget_at_start: number | null;
  income_per_period: number;
  fixed_per_period: number;
}

export interface WhatIf {
  per_day: number;
  projected: number;
  difference: number;
}

export interface BankBudgetResult {
  period: BankPeriodInfo;
  goal: BankGoal | null;
  what_if: WhatIf[];
}

export interface BankPeriodsRequest extends WithEntry {
  /** 1 … 13, default 6. */
  count?: number;
}

export interface BankPeriodRow {
  start: string;
  end: string;
  days: number;
  income: number;
  fixed: number;
  variable: number;
  per_day: number;
  savings_net: number;
  categories: Record<string, number>;
}

/** Oldest first; the last one is the running period. */
export interface BankPeriodsResult {
  periods: BankPeriodRow[];
}

export interface BankTransactionsRequest extends WithEntry {
  start_date?: string;
  end_date?: string;
  account?: string;
  limit?: number;
  /** A date or a transaction id: page back from there. */
  before?: string;
  /** A shop, a category or an amount. */
  search?: string;
  category?: string;
  kind?: TxKind;
  /** The payments of one line of the day budget's calculation. */
  line?: string;
  person?: string;
  name?: string;
  /** The payments behind a question. */
  question?: string;
}

export interface BankAccount {
  key: string;
  name: string;
  number: string;
  type: string;
  balance: number | null;
  currency: string | null;
  /** False for a savings account only seen in transfers. */
  linked: boolean;
  savings_goal: boolean;
}

export interface BankAccountsResult {
  banks: {
    entry_id: string;
    bank: string;
    accounts: BankAccount[];
    last_sync: string | null;
  }[];
}

// ---- household commands (any user unless noted) -----------------------------

/** A category the bridge knows: built-in or added in its options. */
export interface Category {
  key: string;
  label: string;
  icon: string;
  order: number;
  builtin: boolean;
}

export interface CategoriesResult {
  categories: Category[];
}

/** How a cell compares with that row's usual; null for the running column. */
export type UsualFlag = "above" | "below" | "normal" | null;

export interface SpendingTableRequest {
  /** 1 … 13 calendar months (default 6), or `periods` pay periods instead. */
  months?: number;
  periods?: number;
  month_basis?: "paid" | "due";
}

export interface SpendingColumn {
  /** "YYYY-MM" for a month, the start date for a pay period. */
  key: string;
  start: string;
  end: string;
  /** The running month or period. */
  partial: boolean;
}

/** One line of the table: a value and a flag per column. */
export interface SpendingLine {
  values: number[];
  flags: UsualFlag[];
  total: number;
  total_with_partial: number;
  /** What is usual: the average of the last twelve complete columns. */
  average: number;
}

export interface SpendingRow extends SpendingLine {
  category: string;
  label: string;
  icon: string;
}

/** What makes up what was left. */
export type LeftPart =
  "income" | "reimbursed" | "spent" | "savings" | "other_pots";

export interface SpendingTableResult {
  basis: "month" | "period";
  columns: SpendingColumn[];
  rows: SpendingRow[];
  total: SpendingLine;
  /** Salary and extra income per column. */
  income?: SpendingLine;
  savings: SpendingLine & { in: number[]; out: number[] };
  /** What was paid back per column. */
  reimbursed?: { values: number[] };
  /** Net into other savings pots per column. */
  other_pots?: { values: number[] };
  /**
   * What the current accounts gained or lost. The `lines` have their sign
   * and add up to `values`; a payment counts on the day it was made.
   */
  left?: { values: number[]; lines?: Record<LeftPart, number[]> };
  /** `total_pct` flags the total row. */
  threshold: { pct: number; min: number; total_pct?: number };
}

export type TxKind = "expense" | "income" | "transfer" | "reimbursement";

/** One payment, as `transactions` and `bank_transactions` return it. */
export interface TxItem {
  id: string;
  /** The day it was made; the booking date from a bridge without `booked`. */
  date: string;
  /** "HH:MM"; null when the bank gives none. */
  time: string | null;
  /** The day the bank booked it. */
  booked?: string;
  /** Negative = money out. */
  amount: number;
  currency: string;
  /** A clean name for the payment, at most 40 characters. */
  title: string;
  counterparty: string;
  description: string;
  note: string | null;
  category: string | null;
  category_label: string | null;
  category_source: "rule" | "override" | null;
  kind: TxKind;
  transfer_account: string | null;
  account: string;
}

export interface TxPageResult {
  transactions: TxItem[];
  has_more: boolean;
}

export interface TransactionsRequest {
  /** The account's balance sensor. */
  entity_id: string;
  limit?: number;
  /** A date or a transaction id: page back from there. */
  before?: string;
  kind?: TxKind;
  search?: string;
  category?: string;
}

export interface SavingsAccount {
  id: string;
  name: string;
  /** Masked. */
  number: string;
  linked: boolean;
  renamed: boolean;
}

export interface SavingsAccountsResult {
  accounts: SavingsAccount[];
}

/** Admin: read the bank now (costs one of the day's reads). */
export interface BankRefreshResult {
  results: {
    entry_id: string;
    title: string;
    status: "read" | "skipped_hourly_limit" | "refused" | "error";
    retry_in_min?: number;
    message: string | null;
    reads_today: Record<string, number>;
  }[];
}

/** Admin: a category for one payment; null goes back to the rules. */
export interface SetCategoryRequest {
  transaction_id: string;
  category: string | null;
}

/** What spending or saving an amount would do; nothing is changed. */
export type PreviewRequest = { spend: number } | { save: number };

export interface PreviewPart {
  start: string;
  end: string;
  days: number;
  per_day: number;
}

export interface PreviewOutcome {
  left_to_spend: number;
  left_today: number;
  /** What the bills miss; 0 when they are covered. */
  shortfall: number;
  per_day: number;
  /** The days that share a budget: from tomorrow for a spend, from today for a save. */
  parts: PreviewPart[];
  saved: number;
  to_save: number;
  save_on: string | null;
  per_payday: number | null;
  /** Covering the shortfall from savings; null when they can't. */
  from_savings: { amount: number; per_payday: number } | null;
}

export interface PreviewResult {
  before: PreviewOutcome;
  after: PreviewOutcome;
  period: { until: string; payday: string; days: number };
  bills: number;
  usual_per_day: number | null;
  /** The rest is null without a savings goal. */
  calculated: number | null;
  most: number | null;
  paydays_left: number | null;
  goal_date: string | null;
}

/** An account that may be the household's own. `id` is opaque. */
export interface AccountQuestion {
  id: string;
  name: string;
  total: number;
  count: number;
}

export interface AccountAnswer {
  /** The question's id. */
  question: string;
  own: boolean;
}

interface Asked {
  /** Opaque. */
  id: string;
  /** The account, the shop or who paid. */
  name: string;
  total: number;
  count: number;
}

/** Something the bridge needs to know. */
export type Question = Asked &
  (
    | { kind: "salary"; person: string; date: string }
    | { kind: "own_account" }
    /** `usual` is what a payment there normally is. */
    | { kind: "one_off"; date: string; usual: number }
    | { kind: "category" }
  );

/** The answer to a yes-or-no question; a category is picked instead. */
export interface QuestionAnswer {
  /** The question's id. */
  question: string;
  yes: boolean;
}

/** Command name → [request, response]. */
// ---- past days --------------------------------------------------------------

/** Both included, at most 31 days, up to today. */
export interface DaysRequest {
  start: string;
  end: string;
}

/** What one day spent, next to the plan of its pay period. */
export interface PastDayResult {
  date: string;
  spent: number;
  /** Whether every bank has reported it. */
  complete: boolean;
  /** Null when no plan was kept. */
  budget: number | null;
  within: boolean | null;
  /** Largest first; with `unbooked` they add up to `spent`. */
  categories: { category: string; label: string; amount: number }[];
  unbooked: number;
}

export interface DaysResult {
  days: PastDayResult[];
  /** The first day with payments, null without any. */
  first_day: string | null;
  currency: string;
  /** Of a single day: the payments that count, and the fixed costs. */
  payments?: TxItem[];
  fixed_costs?: TxItem[];
}

export interface BankCommands {
  bank_query: [BankQueryRequest, BankQueryResult];
  bank_budget: [BankBudgetRequest, BankBudgetResult];
  bank_periods: [BankPeriodsRequest, BankPeriodsResult];
  bank_transactions: [BankTransactionsRequest, TxPageResult];
  bank_accounts: [WithEntry, BankAccountsResult];
  bank_refresh: [WithEntry, BankRefreshResult];
  categories: [object, CategoriesResult];
  days: [DaysRequest, DaysResult];
  spending_table: [SpendingTableRequest, SpendingTableResult];
  transactions: [TransactionsRequest, TxPageResult];
  savings_accounts: [object, SavingsAccountsResult];
  bank_preview: [PreviewRequest, PreviewResult];
  account_questions: [object, { questions: AccountQuestion[] }];
  answer_account_question: [AccountAnswer, AccountAnswer];
  questions: [object, { questions: Question[] }];
  answer_question: [QuestionAnswer, QuestionAnswer];
  set_category: [SetCategoryRequest, { id: string; category: string | null }];
}

export type BankCommand = keyof BankCommands;
export type BankRequest<C extends BankCommand> = BankCommands[C][0];
export type BankResult<C extends BankCommand> = BankCommands[C][1];

// ---- client ---------------------------------------------------------------

/** True when fibbers-bridge's bank API is installed and the socket can reach it. */
export function hasBankApi(hass: HomeAssistant | undefined): boolean {
  return (
    !!hass?.services?.fibbers_bridge?.bank_query &&
    typeof hass.connection?.sendMessagePromise === "function"
  );
}

/** True when the bridge can work out what an amount would do. */
export const canPreview = (hass: HomeAssistant | undefined): boolean =>
  hasBankApi(hass) && !!hass?.services?.fibbers_bridge?.bank_preview;

/** True when the bridge asks whose an account is. */
export const asksAccounts = (hass: HomeAssistant | undefined): boolean =>
  !!hass?.services?.fibbers_bridge?.bank_account_questions;

/** True when the bridge has every question in one list. */
export const asksQuestions = (hass: HomeAssistant | undefined): boolean =>
  !!hass?.services?.fibbers_bridge?.bank_questions;

/** The message of a failed call; HA rejects with `{ code, message }`, not an Error. */
export function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String(e.message);
  return String(e);
}

/** Whether a failed call was refused because the user is not an admin. */
export const isUnauthorized = (e: unknown): boolean => {
  const cause = e instanceof Error ? e.cause : e;
  return (
    !!cause &&
    typeof cause === "object" &&
    "code" in cause &&
    cause.code === "unauthorized"
  );
};

/** Run one bank command; rejects with a readable, translated Error. */
export async function bankCall<C extends BankCommand>(
  hass: HomeAssistant,
  command: C,
  params?: BankRequest<C>,
): Promise<BankResult<C>> {
  if (!hasBankApi(hass)) throw new Error(t(hass, "finance.bank.unavailable"));
  try {
    return await hass.connection.sendMessagePromise<BankResult<C>>({
      type: `fibbers_bridge/${command}`,
      ...params,
    });
  } catch (e) {
    throw new Error(t(hass, "finance.bank.error", { message: errorText(e) }), {
      cause: e,
    });
  }
}
