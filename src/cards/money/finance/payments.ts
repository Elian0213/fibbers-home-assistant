/* ================================================================== *
 * payments — reading and sifting payments (the bridge's transaction
 * items) for the payments dialog and fibbers-transactions: the kind
 * filters, the search in what is loaded and at the bridge, several
 * accounts as one list and the items a balance sensor carries in
 * `recent_transactions`.
 * ================================================================== */
import type { ReactiveController, ReactiveControllerHost } from "lit";

import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import type { BankRequest, TxItem, TxKind } from "../bank-api";
import { isDay, list, obj, str } from "./attrs";
import type { DialogSpec } from "./dialog";
import { day, signedEuros } from "./format";
import { TYPING_MS } from "./preview";
import { BridgeQuery } from "./store";

/**
 * The bridge's catch-all category: payments no rule has a category for
 * (fibbers-bridge finance/rules.py, FALLBACK_CATEGORY).
 */
export const CATCH_ALL = "overig";

/** The filter chips: everything, money out, money in, moves between own accounts. */
export const PAYMENT_FILTERS = ["all", "out", "in", "transfers"] as const;

export type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

const KINDS: Record<Exclude<PaymentFilter, "all">, TxKind[]> = {
  out: ["expense"],
  in: ["income", "reimbursement"],
  transfers: ["transfer"],
};

const ALL_KINDS: TxKind[] = ["expense", "income", "reimbursement", "transfer"];

/** The payments a filter chip keeps. */
export const byFilter = (txs: TxItem[], f: PaymentFilter): TxItem[] =>
  f === "all" ? txs : txs.filter((tx) => KINDS[f].includes(tx.kind));

/** The payments of one kind. */
export const byKind = (txs: TxItem[], kind: TxKind): TxItem[] =>
  txs.filter((tx) => tx.kind === kind);

/**
 * The payments matching a search: the words in the name, the shop or the
 * category, or the amount as typed ("11.36", "11,36" or "11").
 */
export function search(txs: TxItem[], query: string): TxItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return txs;
  const amount = q.replace(",", ".").replace(/^[−-]/, "");
  return txs.filter(
    (tx) =>
      [tx.title, tx.counterparty, tx.category_label ?? ""].some((s) =>
        s.toLowerCase().includes(q),
      ) || Math.abs(tx.amount).toFixed(2).startsWith(amount),
  );
}

// Without a time a payment comes after those of its day that have one.
const when = (tx: TxItem): string => `${tx.date} ${tx.time ?? ""}`;

/**
 * Several lists of payments as one, newest first. An account linked through
 * two banks sends its payments twice, with the same id: each shows once.
 */
export const newestFirst = (lists: TxItem[][]): TxItem[] => [
  ...new Map(
    lists
      .flat()
      .sort((a, b) => when(b).localeCompare(when(a)))
      .map((tx) => [`${tx.account} ${tx.id}`, tx]),
  ).values(),
];

/** A newest-first list per day. */
export function byDay(txs: TxItem[]): { date: string; payments: TxItem[] }[] {
  const days = new Map<string, TxItem[]>();
  txs.forEach((tx) => days.set(tx.date, [...(days.get(tx.date) ?? []), tx]));
  return [...days].map(([date, payments]) => ({ date, payments }));
}

// ---- searching ------------------------------------------------------------

/** The most payments the bridge sends for one account in one call. */
export const PER_ACCOUNT = 500;

type Source = "transactions" | "bank_transactions";

/** One question to the bridge for payments. */
export type PaymentCall = [Source, BankRequest<Source>];

/** An account's payments, any user may ask. */
export const accountCall = (entity: string): PaymentCall => [
  "transactions",
  { entity_id: entity, limit: PER_ACCOUNT },
];

/**
 * A search field's text and what it finds: at once in the payments that are
 * loaded, and after a pause in the typing at the bridge, which looks further
 * back. A bridge that can't search leaves it at the loaded ones.
 */
export class PaymentSearch implements ReactiveController {
  text = "";

  private _timer?: ReturnType<typeof setTimeout>;

  // What the bridge was asked; empty while there is nothing to find.
  private _asked = "";

  // Its last answer, to narrow down while the next one is on its way.
  private _last: TxItem[] = [];

  private _found: BridgeQuery<Source>;

  constructor(
    private host: ReactiveControllerHost & { hass?: HomeAssistant },
    calls: () => PaymentCall[],
  ) {
    this._found = new BridgeQuery<Source>(host, () =>
      this._asked
        ? calls().map(([c, params]): PaymentCall => [
            c,
            { ...params, search: this._asked },
          ])
        : null,
    );
    // After the query, so its answer is there when this one looks.
    host.addController(this);
  }

  /** Look for `text`; `wait` 0 asks the bridge at once. */
  look(text: string, wait = TYPING_MS): void {
    this.text = text;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._asked = text.trim();
      this.host.requestUpdate();
    }, wait);
    this.host.requestUpdate();
  }

  /** Forget the answer: the search now goes through other accounts. */
  restart(): void {
    this._last = [];
  }

  private get _answered(): boolean {
    const q = this._found;
    return (
      !!this._asked &&
      this._asked === this.text.trim() &&
      !!q.values &&
      !q.loading &&
      !q.error
    );
  }

  /** Keep the bridge's answer once it is there. */
  hostUpdate(): void {
    if (this._answered)
      this._last = newestFirst(
        this._found.values!.map((page) => page.transactions),
      );
  }

  /** Nothing is asked any more once the card is gone. */
  hostDisconnected(): void {
    clearTimeout(this._timer);
  }

  /** The payments that match, out of the `loaded` ones and the bridge's. */
  matches(loaded: TxItem[]): TxItem[] {
    if (!this.text.trim()) return loaded;
    if (this._answered) return this._last;
    return search(newestFirst([loaded, this._last]), this.text);
  }
}

// ---- income ---------------------------------------------------------------

/** One sender of money that came in, with the accounts it paid into. */
export interface IncomeSource {
  name: string;
  accounts: string[];
  total: number;
  payments: TxItem[];
}

/**
 * What came in, per sender, largest first: salary and extra income, as the
 * "Came in" figure counts it, so no refunds or transfers.
 */
export function incomeSources(txs: TxItem[]): IncomeSource[] {
  const sources = new Map<string, IncomeSource>();
  byKind(txs, "income").forEach((tx) => {
    const name = tx.counterparty || tx.title;
    const key = name.toLowerCase();
    const source = sources.get(key) ?? {
      name,
      accounts: [],
      total: 0,
      payments: [],
    };
    source.total += tx.amount;
    source.payments.push(tx);
    if (!source.accounts.includes(tx.account)) source.accounts.push(tx.account);
    sources.set(key, source);
  });
  return [...sources.values()].sort((a, b) => b.total - a.total);
}

function readTx(v: unknown): TxItem | null {
  const o = obj(v);
  if (!o || !str(o.id) || !isDay(o.date) || typeof o.amount !== "number")
    return null;
  const kind = ALL_KINDS.find((k) => k === o.kind);
  if (!kind) return null;
  return {
    ...(o as unknown as TxItem),
    title: str(o.title) || str(o.counterparty),
    category_label: str(o.category_label) || null,
    kind,
  };
}

/** A balance sensor's `recent_transactions`, malformed items dropped. */
export const readTxItems = (v: unknown): TxItem[] => list(v, readTx);

/** Whether a payment's category can be changed here: money out, by an admin. */
export const canChange = (
  hass: { user?: { is_admin?: boolean } } | undefined,
  tx: TxItem,
): boolean => !!hass?.user?.is_admin && tx.kind === "expense";

/**
 * "−€18.40, Thu 27 Feb, 14:32, Sam", and on a second line the day it was
 * booked when that is another one. Without `booked` the date is the booking
 * date, and the time may be that of another day.
 */
function paidWhen(hl: unknown, tx: TxItem): string {
  const { date, booked, account } = tx;
  const amount = signedEuros(hl, tx.amount, true);
  const paid = [amount, day(hl, date), booked && tx.time, account]
    .filter(Boolean)
    .join(", ");
  return booked && booked !== date
    ? `${paid}\n${t(hl, "money.change.booked", { day: day(hl, booked) })}`
    : paid;
}

/** The change-category dialog for one payment, with when it was paid. */
export const changeCategory = (hl: unknown, tx: TxItem): DialogSpec => ({
  title: t(hl, "money.change.title", { shop: tx.counterparty || tx.title }),
  subtitle: paidWhen(hl, tx),
  params: {
    shop: tx.counterparty || tx.title,
    transaction_id: tx.id,
    category: tx.category,
  },
});
