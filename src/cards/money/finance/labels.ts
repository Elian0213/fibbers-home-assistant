/* ================================================================== *
 * labels — the words the finance cards show for the bridge's keys. No key
 * reaches the screen raw:
 * explanation, advice and allowance keys come with params (`{key, params}`)
 * and are worded from src/translations, money params as euros and dates as
 * "24 Dec".
 * An unknown key shows as readable words ("eating_out" → "Eating out") and
 * logs one warning, so a newer bridge never leaves a blank or a raw key.
 * ================================================================== */
import { t } from "@shared/i18n";

import { isDay } from "./attrs";
import type { Income } from "./day-budget";
import { date, euros } from "./format";

/** The params of one bridge message. */
export type MessageParams = Record<string, unknown>;

/** One `{key, params}` message from a household sensor. */
export interface Message {
  key: string;
  params?: MessageParams;
}

/** The message groups that have a translation table. */
export type MessageGroup = "explanation" | "advice" | "allowance";

// Param names that hold euros, and those that hold a day.
const MONEY = new Set([
  "amount",
  "budget",
  "over",
  "per_day",
  "per_day_change",
  "per_day_from_tomorrow",
  "shortfall",
  "spent",
  "threshold",
  "to_keep",
]);
const DAYS = new Set(["date"]);

const warned = new Set<string>();

/** Log a missing label once per page, so it can be added. */
function warnUnknown(what: string, key: string): void {
  const id = `${what}:${key}`;
  if (warned.has(id)) return;
  warned.add(id);
  // eslint-disable-next-line no-console -- the one place a missing label is reported
  console.warn(`fibbers: no ${what} label for "${key}"; showing it as words`);
}

/** "eating_out" → "Eating out": a key as words, the fallback for any label. */
export function readable(key: string): string {
  const words = key.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The params ready for `t()`: euros and dates written for the reader, and a
 * `count` (from `count` or `days`) so a `_one` string is picked for one.
 */
export function formatParams(
  hl: unknown,
  params: MessageParams = {},
): MessageParams {
  const out: MessageParams = { ...params };
  Object.entries(params).forEach(([k, v]) => {
    if (MONEY.has(k) && Number.isFinite(Number(v)))
      out[k] = euros(hl, Number(v));
    else if (DAYS.has(k) && isDay(v)) out[k] = date(hl, v);
  });
  out.count = params.count ?? params.days;
  return out;
}

const messagePath = (group: MessageGroup, key: string, part?: string): string =>
  `money.${group}.${key}${part ? `.${part}` : ""}`;

/** Whether this version has words for a message; a newer bridge can send more. */
export function hasMessage(
  hl: unknown,
  group: MessageGroup,
  { key }: Message,
  part?: string,
): boolean {
  const path = messagePath(group, key, part);
  return t(hl, path) !== path;
}

/**
 * The sentence for a bridge message, e.g. an explanation key. `part` picks
 * a sub-string of a message with several (an advice's "title" or "line").
 */
export function messageText(
  hl: unknown,
  group: MessageGroup,
  { key, params }: Message,
  part?: string,
): string {
  const path = messagePath(group, key, part);
  // A negative amount is money that went over: its own sentence, the
  // amount without its sign.
  const amount = Number(params?.amount);
  if (amount < 0) {
    const over = `${path}_negative`;
    const text = t(hl, over, formatParams(hl, { ...params, amount: -amount }));
    if (text !== over) return text;
  }
  const text = t(hl, path, formatParams(hl, params));
  if (text !== path) return text;
  warnUnknown(group, key);
  return readable(key);
}

/** "Care allowance"; just "Allowance" for one set up by hand. */
export const allowanceName = (hl: unknown, name: string | null): string =>
  messageText(hl, "allowance", { key: name ?? "toeslag" });

/** "Sam, salary" or "Care allowance, Robin". */
export const incomeName = (
  hl: unknown,
  { kind, name, person }: Pick<Income, "kind" | "name" | "person">,
): string =>
  kind === "salary"
    ? t(hl, "money.income.salary", { person })
    : t(hl, "money.income.allowance", {
        name: allowanceName(hl, name),
        person,
      });

/**
 * A category as the household named it. One called bills, or what the cards
 * call everything fixed, is "Other bills", or it would look like the total.
 */
export const categoryName = (hl: unknown, label: string): string => {
  const all = [t(hl, "money.flow.bills"), t(hl, "money.categories.bills")];
  return [...all, "Bills"].some(
    (name) => name.toLowerCase() === label.trim().toLowerCase(),
  )
    ? t(hl, "money.categories.other_bills")
    : label;
};

/** The `{key, params}` messages in an attribute; anything malformed is dropped. */
export const messages = (raw: unknown): Message[] =>
  Array.isArray(raw)
    ? raw.filter(
        (m): m is Message =>
          !!m && typeof m === "object" && typeof m.key === "string",
      )
    : [];

/** "Eating out" → "eating out", for inside a sentence; "TV" stays "TV". */
export const midSentence = (label: string): string =>
  /^\p{Lu}(?!\p{Lu})/u.test(label)
    ? label.charAt(0).toLowerCase() + label.slice(1)
    : label;
