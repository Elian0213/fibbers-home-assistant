/* ================================================================== *
 * parts — the markup every finance card repeats: the question title, the
 * one-meaning colours, buttons and the loading, empty and error states.
 * Each state keeps the card at its final height, so nothing jumps or
 * collapses to zero while data loads.
 * ================================================================== */
import { html, nothing, svg, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import {
  isUnauthorized,
  type TxItem,
  type TxKind,
  type UsualFlag,
} from "../bank-api";
import { date as shortDate, signedEuros } from "./format";

/**
 * Colour has one meaning on every finance card: green is good or free to
 * spend, amber reserved or needs attention, red over or taken out, blue
 * savings.
 */
export type Tone = "good" | "reserved" | "over" | "savings" | "plain";

/** Per tone: text, a solid fill and a soft background. Literal classes for Tailwind. */
export const TONE: Record<Tone, { text: string; fill: string; soft: string }> =
  {
    good: {
      text: "text-accent",
      fill: "bg-accent",
      soft: "bg-accentbg text-accent",
    },
    reserved: {
      text: "text-amber",
      fill: "bg-amber",
      soft: "bg-amberbg text-amber",
    },
    over: { text: "text-red", fill: "bg-red", soft: "bg-redbg text-red" },
    savings: {
      text: "text-blue",
      fill: "bg-blue",
      soft: "bg-bluebg text-blue",
    },
    plain: { text: "text-ink", fill: "bg-ink2", soft: "bg-card2 text-ink2" },
  };

/** The card's question, as its heading, with optional content on the right. */
export const cardTitle = (
  text: string,
  right: unknown = nothing,
): TemplateResult =>
  html`<div class="flex flex-wrap items-baseline justify-between gap-2">
    <h2 class="m-0 text-[17px] font-bold text-ink">${text}</h2>
    ${right}
  </div>`;

/** The heading of a section inside a dialog. */
export const sectionTitle = (text: string): TemplateResult =>
  html`<h3 class="m-0 text-[15px] font-semibold text-ink">${text}</h3>`;

/** A line of words where a section has no rows. */
export const sectionNote = (text: string): TemplateResult =>
  html`<p class="m-0 py-2 text-[14px] text-ink2">${text}</p>`;

/** A small coloured pill: a verdict or a status word. */
export const pill = (text: string, tone: Tone): TemplateResult =>
  html`<span
    class="${cx(
      "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold",
      TONE[tone].soft,
    )}"
    >${text}</span
  >`;

/** A thin arrow drawn as `d`, for a row or button that leads somewhere. */
export const chevron = (d: string): TemplateResult =>
  html`<svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${svg`<path d=${d}></path>`}
  </svg>`;

/** A secondary action: a real button, 44 px high. */
export const actionButton = (
  label: string,
  onClick: (e: Event) => void,
): TemplateResult =>
  html`<button
    type="button"
    class="${cx(
      "min-h-[var(--fib-hit)] rounded-[12px] border border-line bg-card2 px-[18px] text-[14px] font-semibold text-ink",
      pressable({ hover: "bright" }),
    )}"
    @click=${onClick}
  >
    ${label}
  </button>`;

/**
 * A line of a sum: label left, amount right. `total` draws the result line
 * of the sum: a rule above, bold.
 */
export const sumRow = (
  label: string,
  value: string,
  tone: Tone = "plain",
  total = false,
): TemplateResult =>
  html`<div
    class="${cx(
      "flex justify-between gap-3 text-[15px]",
      TONE[tone].text,
      total && "border-t border-line pt-3 text-[17px] font-bold",
    )}"
  >
    <span>${label}</span>
    <span class="font-semibold tabular-nums">${value}</span>
  </div>`;

/** The smaller line under a row's title. */
type Sub = string | TemplateResult;

/**
 * A row's smaller line: a status, in its colour when it asks for
 * attention, then who it is for.
 */
export function subLine(status: string, tone: Tone, who?: string | null): Sub {
  if (!status) return who ?? "";
  const said =
    tone === "plain"
      ? status
      : html`<span class="${TONE[tone].text}">${status}</span>`;
  return who ? html`${said} · ${who}` : said;
}

/** A row of a list: a title (and a smaller line under it), an amount right. */
export const listRow = (
  title: string,
  value: string,
  tone: Tone = "plain",
  sub: Sub = "",
): TemplateResult =>
  html`<span
    class="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0"
  >
    <span class="min-w-0 flex-1">
      <span class="block truncate text-[15px] font-medium text-ink"
        >${title}</span
      >
      ${sub ? html`<span class="block text-[13px] text-ink2">${sub}</span>` : ""}
    </span>
    <span
      class="${cx("text-[15px] font-semibold tabular-nums", TONE[tone].text)}"
      >${value}</span
    >
  </span>`;

/** A row of a dated list: the date, a title (and who), an amount right. */
export const datedRow = (
  date: string,
  title: string,
  value: string,
  tone: Tone = "plain",
  sub: Sub = "",
): TemplateResult =>
  html`<span
    class="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0"
  >
    <span class="w-14 shrink-0 text-[13.5px] text-ink2">${date}</span>
    <span class="min-w-0 flex-1">
      <span class="block truncate text-[15px] font-medium text-ink"
        >${title}</span
      >
      ${sub ? html`<span class="block text-[13px] text-ink2">${sub}</span>` : ""}
    </span>
    <span
      class="${cx("text-[15px] font-semibold tabular-nums", TONE[tone].text)}"
      >${value}</span
    >
  </span>`;

const PAYMENT_TONE: Record<TxKind, Tone> = {
  expense: "plain",
  income: "good",
  reimbursement: "good",
  transfer: "savings",
};

/** What a payment was: its category, or for money in and moves the kind. */
export const paymentWhat = (hl: unknown, tx: TxItem): string =>
  tx.kind === "expense"
    ? tx.category_label || t(hl, "money.payments.no_category")
    : t(hl, `money.payments.kind.${tx.kind}`);

/**
 * One payment: its name; the time, what it was and the account under it;
 * the amount in cents, money in green and moves in blue. `dated` puts the
 * day in front, for a list without day headings; `onTap` makes the row a
 * button that changes its category.
 */
export function paymentRow(
  hl: unknown,
  tx: TxItem,
  { dated = false, onTap }: { dated?: boolean; onTap?: () => void } = {},
): TemplateResult {
  const sub = [
    tx.time,
    paymentWhat(hl, tx),
    tx.account,
    onTap && t(hl, "money.payments.change"),
  ]
    .filter(Boolean)
    .join(" · ");
  const amount = signedEuros(hl, tx.amount, true);
  const tone = PAYMENT_TONE[tx.kind];
  const row = dated
    ? datedRow(shortDate(hl, tx.date), tx.title, amount, tone, sub)
    : listRow(tx.title, amount, tone, sub);
  return onTap
    ? html`<button
        type="button"
        class="${cx(
          // The row inside is its button's last child and drops its rule.
          "block w-full border-b border-line text-left last:border-b-0",
          pressable({ hover: "bright" }),
        )}"
        @click=${onTap}
      >
        ${row}
      </button>`
    : row;
}

/**
 * How a past amount compares with usual, in a plain word: above, about or
 * below usual, or "still running" for a month that is not over.
 */
export const usualWord = (hl: unknown, flag: UsualFlag): string =>
  t(hl, `money.usual.${flag ?? "running"}`);

/**
 * The colour of a comparison with usual. More spending than usual is red
 * and less is green; for savings (`saving`) it is the other way round.
 */
export function usualTone(flag: UsualFlag, saving = false): Tone {
  if (flag === "above") return saving ? "good" : "over";
  if (flag === "below") return saving ? "over" : "good";
  return "plain";
}

// ---- the three states -----------------------------------------------------

/** Grey blocks in the card's final height while its data loads. */
export const loadingState = (hl: unknown, height: number): TemplateResult =>
  html`<div
    class="grid content-start gap-3"
    style="min-height:${height}px"
    role="status"
    aria-busy="true"
  >
    <span class="sr-only">${t(hl, "money.state.loading")}</span>
    <div class="h-5 w-2/5 animate-pulse rounded-md bg-card2"></div>
    <div class="h-10 w-3/5 animate-pulse rounded-md bg-card2"></div>
    <div class="h-4 w-4/5 animate-pulse rounded-md bg-card2"></div>
  </div>`;

/** Why a section has no data: only an admin may ask, an error, or loading. */
export function sectionState(
  hl: unknown,
  error: Error | undefined,
): TemplateResult {
  if (!error) return sectionNote(t(hl, "money.state.loading"));
  return sectionNote(
    isUnauthorized(error) ? t(hl, "money.state.admin_only") : error.message,
  );
}

/** Nothing to show yet, said in words. */
export const emptyState = (text: string, height: number): TemplateResult =>
  html`<div
    class="flex items-center justify-center px-4 text-center text-[14px] text-ink2"
    style="min-height:${height}px"
  >
    ${text}
  </div>`;

/** Something went wrong: what, and a button to try again. */
export const errorState = (
  hl: unknown,
  message: string,
  retry: () => void,
  height: number,
): TemplateResult =>
  html`<div
    class="flex flex-col items-center justify-center gap-3 px-4 text-center"
    style="min-height:${height}px"
    role="alert"
  >
    <div class="text-[14px] text-ink2">${message}</div>
    ${actionButton(t(hl, "money.state.retry"), retry)}
  </div>`;
