/* ================================================================== *
 * store — the finance cards' shared data layer. Each bridge command is
 * fetched once per page for a given set of params and the result is shared
 * by every card that asks for it; it is fetched again when one of the
 * banks' last-sync sensors changes (a bank sync) or after a write.
 * month.ts holds the month the Past cards show.
 *
 *   private _table = new BridgeQuery(this, () => [
 *     "spending_table",
 *     { months: 13 },
 *   ]);
 *   …  this._table.value?.rows
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import {
  bankCall,
  errorText,
  hasBankApi,
  type BankCommand,
  type BankRequest,
  type BankResult,
} from "../bank-api";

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

// fibbers-bridge names it `sensor.<bank>_last_sync`, `_last_sync_2` for a
// second bank with the same name.
const LAST_SYNC = /^sensor\..+_last_sync(_\d+)?$/;

type States = Record<string, { state: string } | undefined>;

// Every card asks once per hass push; the push's states object is the key.
const SIGNATURES = new WeakMap<States, string>();

/** The banks' last-sync states in one string; it changes with every sync. */
export function syncSignature(states: States | undefined): string {
  if (!states) return "";
  let sig = SIGNATURES.get(states);
  if (sig == null) {
    sig = Object.keys(states)
      .filter((id) => LAST_SYNC.test(id))
      .sort()
      .map((id) => `${id}=${states[id]?.state ?? ""}`)
      .join("|");
    SIGNATURES.set(states, sig);
  }
  return sig;
}

/** Whether a bank synced between two hass pushes. */
export const syncChanged = (
  before: { states: States } | undefined,
  after: { states: States } | undefined,
): boolean => syncSignature(before?.states) !== syncSignature(after?.states);

export interface CacheEntry {
  sig: string;
  promise: Promise<unknown>;
  settled: boolean;
  value?: unknown;
  error?: Error;
}

const CACHE = new Map<string, CacheEntry>();

// The store's own events: every card on the page listens to the same bus.
const bus = new EventTarget();

/** Fired after a write; every query fetches again. */
const INVALIDATED = "invalidated";

/** Whether a cached call can be reused: no bank sync since it started. */
export const isFresh = (
  e: CacheEntry | undefined,
  sig: string,
): e is CacheEntry => !!e && e.sig === sig;

function cachedCall(
  hass: HomeAssistant,
  command: BankCommand,
  params: object,
  sig: string,
): CacheEntry {
  const key = cacheKey(command, params);
  const hit = CACHE.get(key);
  if (isFresh(hit, sig)) return hit;
  const entry: CacheEntry = { sig, settled: false, promise: Promise.resolve() };
  entry.promise = bankCall(hass, command, params)
    .then((v) => {
      entry.value = v;
    })
    .catch((e: unknown) => {
      entry.error = e instanceof Error ? e : new Error(errorText(e));
    })
    .finally(() => {
      entry.settled = true;
    });
  CACHE.set(key, entry);
  return entry;
}

/** Drop every cached result and tell every query to fetch again. */
export function invalidate(): void {
  CACHE.clear();
  bus.dispatchEvent(new Event(INVALIDATED));
}

// ---- writes ---------------------------------------------------------------

/** Run a command that changes bridge data, then refresh every card. */
export async function bridgeWrite<C extends BankCommand>(
  hass: HomeAssistant,
  command: C,
  params: BankRequest<C>,
): Promise<BankResult<C>> {
  const result = await bankCall(hass, command, params);
  invalidate();
  return result;
}

/** Call a fibbers_bridge service, then refresh every card. */
async function bridgeService(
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
  invalidate();
}

/** Make `account` (an account key) the savings-goal account. */
export const setSavingsAccount = (hass: HomeAssistant, account: string) =>
  bridgeService(hass, "bank_set_savings_account", { account });

/** Teach the bridge that `keyword` in a payee means `category`. */
export const addBankRule = (
  hass: HomeAssistant,
  category: string,
  keyword: string,
) => bridgeService(hass, "bank_add_rule", { category, keyword });

// ---- controller -----------------------------------------------------------

type Host = ReactiveControllerHost & { hass?: HomeAssistant };

/**
 * Runs one bridge command for a card. `args` returns `[command, params]`, or
 * null to skip; it is re-read on every host update, so params may come from
 * config or state. The previous value stays visible while a refetch runs.
 */
export class BridgeQuery<C extends BankCommand> implements ReactiveController {
  value?: BankResult<C>;

  error?: Error;

  loading = false;

  private _key = "";

  private _sig = "";

  private _entry?: CacheEntry;

  constructor(
    private host: Host,
    private args: () => [C, BankRequest<C>] | null,
  ) {
    host.addController(this);
  }

  /** False when fibbers-bridge isn't there (nothing will load). */
  get available(): boolean {
    return hasBankApi(this.host.hass);
  }

  private _onInvalidated = (): void => {
    this._key = "";
    this.host.requestUpdate();
  };

  /** Re-check on the next update after reconnecting. */
  hostConnected(): void {
    this._key = "";
    bus.addEventListener(INVALIDATED, this._onInvalidated);
  }

  /** Stop listening for writes. */
  hostDisconnected(): void {
    bus.removeEventListener(INVALIDATED, this._onInvalidated);
  }

  /** Fetch before render when the params changed or a bank synced. */
  hostUpdate(): void {
    const { hass } = this.host;
    const a = this.args();
    if (!hass || !a || !hasBankApi(hass)) return;
    const [command, params] = a;
    const key = cacheKey(command, params);
    const sig = syncSignature(hass.states);
    if (key === this._key && sig === this._sig) return;
    this._key = key;
    this._sig = sig;
    this._track(cachedCall(hass, command, params, sig));
  }

  /** Fetch again now, past the cache (the retry button). */
  refresh(): void {
    const a = this.args();
    if (a) CACHE.delete(cacheKey(a[0], a[1]));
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
