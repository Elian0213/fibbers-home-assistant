/* ================================================================== *
 * bank-api — a typed client for fibbers-bridge's bank websocket commands
 * (`fibbers_bridge/bank_*`, admin only) and a Lit controller that runs one of
 * them for a card: cached by command + params, deduped while in flight, and
 * refetched when the bridge's wallet / payday sensors change (a bank sync).
 *
 *   private _week = new BankQuery(this, () => [
 *     "bank_query",
 *     { range: { period: 0 }, group_by: ["day"] },
 *   ]);
 *   …  this._week.value?.rows
 *
 * All wire types live in this file so a contract change is one edit.
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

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
  plan?: string;
  /** What-if daily budgets to project. */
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

export interface WalletToday {
  wallet: number;
  daily_budget: number;
  spent_today: number;
  daily_budget_tomorrow: number;
  days_left: number;
}

export interface WalletWeek {
  wallet: number;
  week_budget: number;
  spent_week: number;
  week_start: string;
  week_end: string;
  next_week_budget: number | null;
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
  mode: "goal" | "plan" | null;
  wallet_today: WalletToday | null;
  wallet_week: WalletWeek | null;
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
}

export interface BankTransaction {
  date: string;
  /** "HH:MM" when the bank reports it. */
  time: string | null;
  /** Negative = money out. */
  amount: number;
  shop: string;
  name: string;
  description: string;
  kind: BankKind;
  /** Only spending and refunds carry one. */
  category: string | null;
  /** Masked, e.g. "···1234". */
  account: string;
  account_name: string;
}

/** Newest first. */
export interface BankTransactionsResult {
  transactions: BankTransaction[];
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

/** Command name → [request, response]. */
export interface BankCommands {
  bank_query: [BankQueryRequest, BankQueryResult];
  bank_budget: [BankBudgetRequest, BankBudgetResult];
  bank_periods: [BankPeriodsRequest, BankPeriodsResult];
  bank_transactions: [BankTransactionsRequest, BankTransactionsResult];
  bank_accounts: [WithEntry, BankAccountsResult];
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

// HA rejects ws calls with `{ code, message }`, not an Error.
function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) return String(e.message);
  return String(e);
}

/** Run one bank command; rejects with a readable, translated Error. */
export async function bankCall<C extends BankCommand>(
  hass: HomeAssistant,
  command: C,
  params: BankRequest<C> = {},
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

/** Totals of transactions, filtered and grouped (`fibbers_bridge/bank_query`). */
export const bankQuery = (h: HomeAssistant, p: BankQueryRequest = {}) =>
  bankCall(h, "bank_query", p);
/** Pay period, wallets, goal and what-if projections. */
export const bankBudget = (h: HomeAssistant, p: BankBudgetRequest = {}) =>
  bankCall(h, "bank_budget", p);
/** The last N salary periods, oldest first. */
export const bankPeriods = (h: HomeAssistant, p: BankPeriodsRequest = {}) =>
  bankCall(h, "bank_periods", p);
/** Transactions, newest first. */
export const bankTransactions = (
  h: HomeAssistant,
  p: BankTransactionsRequest = {},
) => bankCall(h, "bank_transactions", p);
/** Accounts per bank with balances and the savings-goal flag. */
export const bankAccounts = (h: HomeAssistant, p: WithEntry = {}) =>
  bankCall(h, "bank_accounts", p);

// Shared by every BankQuery on the page.
const CACHE = new Map<string, CacheEntry>();

/** Fired on window after a bank rule or setting changed; every BankQuery refetches. */
const BANK_CHANGED = "fibbers-bank-changed";

async function bankService(
  hass: HomeAssistant,
  service: string,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    await hass.callService("fibbers_bridge", service, data);
  } catch (e) {
    throw new Error(t(hass, "finance.bank.error", { message: errorText(e) }), {
      cause: e,
    });
  }
  CACHE.clear();
  window.dispatchEvent(new CustomEvent(BANK_CHANGED));
}

/** Make `account` (an account key) the savings-goal account. */
export const setSavingsAccount = (hass: HomeAssistant, account: string) =>
  bankService(hass, "bank_set_savings_account", { account });

/** Teach the bridge that `keyword` in a payee means `category`. */
export const addBankRule = (
  hass: HomeAssistant,
  category: string,
  keyword: string,
) => bankService(hass, "bank_add_rule", { category, keyword });

// ---- cache ----------------------------------------------------------------

/** JSON with sorted object keys, so `{a,b}` and `{b,a}` give the same key. */
function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map(
        (k) =>
          `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`,
      )
      .join(",")}}`;
  return JSON.stringify(v ?? null);
}

/** The cache key of one call: command + params, independent of key order. */
export const cacheKey = (command: string, params: object = {}): string =>
  `${command}:${stableJson(params)}`;

/** The watched entities' states in one string; it changes when any of them does. */
export const watchSignature = (
  states: Record<string, { state: string } | undefined> | undefined,
  ids: string[],
): string => ids.map((id) => states?.[id]?.state ?? "").join("|");

export interface CacheEntry {
  at: number;
  sig: string;
  promise: Promise<unknown>;
  settled: boolean;
  value?: unknown;
  error?: Error;
}

/**
 * Whether a cached call can be reused: same sensor signature (no bank sync since)
 * and either still in flight or younger than `ttl`.
 */
export const isFresh = (
  e: CacheEntry | undefined,
  sig: string,
  now: number,
  ttl: number,
): e is CacheEntry => !!e && e.sig === sig && (!e.settled || now - e.at < ttl);

function cachedCall(
  hass: HomeAssistant,
  command: BankCommand,
  params: object,
  sig: string,
  ttl: number,
): CacheEntry {
  const key = cacheKey(command, params);
  const hit = CACHE.get(key);
  if (isFresh(hit, sig, Date.now(), ttl)) return hit;
  const entry: CacheEntry = {
    at: Date.now(),
    sig,
    settled: false,
    promise: Promise.resolve(),
  };
  entry.promise = bankCall(hass, command, params as BankRequest<typeof command>)
    .then((v) => {
      entry.value = v;
    })
    .catch((e: unknown) => {
      entry.error = e instanceof Error ? e : new Error(errorText(e));
    })
    .finally(() => {
      entry.settled = true;
      entry.at = Date.now();
    });
  CACHE.set(key, entry);
  return entry;
}

// ---- controller -----------------------------------------------------------

export interface BankQueryOptions {
  /** Entities whose state change means new bank data (a sync). */
  watch?: string[];
  /** How long a result is reused without a sync, in ms. */
  ttl?: number;
}

const DEFAULT_WATCH = ["sensor.bank_wallet_today", "sensor.bank_next_payday"];

const DEFAULT_TTL = 30e3;

type Host = ReactiveControllerHost & { hass?: HomeAssistant };

/**
 * Runs one bank command for a card. `args` returns `[command, params]`, or null
 * to skip; it is re-read on every host update, so params may come from config or
 * state. The previous value stays visible while a refetch runs.
 */
export class BankQuery<C extends BankCommand> implements ReactiveController {
  value?: BankResult<C>;

  error?: Error;

  loading = false;

  private _key = "";

  private _sig = "";

  private _entry?: CacheEntry;

  constructor(
    private host: Host,
    private args: () => [C, BankRequest<C>] | null,
    private opts: BankQueryOptions = {},
  ) {
    host.addController(this);
  }

  /** False when fibbers-bridge's bank API isn't there (nothing will load). */
  get available(): boolean {
    return hasBankApi(this.host.hass);
  }

  private _onChanged = (): void => this.refresh();

  /** Re-check on the next update after reconnecting. */
  hostConnected(): void {
    this._key = "";
    window.addEventListener(BANK_CHANGED, this._onChanged);
  }

  /** Stop listening for bank changes. */
  hostDisconnected(): void {
    window.removeEventListener(BANK_CHANGED, this._onChanged);
  }

  /** Fetch before render when the params, a watched sensor or the ttl say so. */
  hostUpdate(): void {
    const { hass } = this.host;
    const a = this.args();
    if (!hass || !a || !hasBankApi(hass)) return;
    const [command, params] = a;
    const key = cacheKey(command, params);
    const sig = watchSignature(hass.states, this.opts.watch || DEFAULT_WATCH);
    const ttl = this.opts.ttl ?? DEFAULT_TTL;
    if (
      key === this._key &&
      sig === this._sig &&
      isFresh(this._entry, sig, Date.now(), ttl)
    )
      return;
    this._key = key;
    this._sig = sig;
    this._track(cachedCall(hass, command, params, sig, ttl));
  }

  /** Fetch again now, past the cache. */
  refresh(): void {
    const { hass } = this.host;
    const a = this.args();
    if (!hass || !a || !hasBankApi(hass)) return;
    CACHE.delete(cacheKey(a[0], a[1]));
    this._key = "";
    this.host.requestUpdate();
  }

  private _track(entry: CacheEntry): void {
    this._entry = entry;
    if (entry.settled) {
      this._apply(entry);
      return;
    }
    this.loading = true;
    entry.promise.then(() => {
      if (this._entry !== entry) return; // params changed meanwhile
      this._apply(entry);
      this.host.requestUpdate();
    });
  }

  private _apply(entry: CacheEntry): void {
    this.loading = false;
    this.error = entry.error;
    if (!entry.error) this.value = entry.value as BankResult<C>;
  }
}
