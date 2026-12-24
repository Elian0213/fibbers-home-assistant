/* ================================================================== *
 * parts — the markup every finance card and window repeats: headings,
 * buttons, rows, the one-meaning colours and the loading, empty and error
 * states.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { HomeAssistant } from "@/types/home-assistant";

import {
  isUnauthorized,
  type TxItem,
  type TxKind,
  type UsualFlag,
} from "../bank-api";
import { day, signedEuros } from "./format";
import { icon, type IconName } from "./icons";
import { categoryName } from "./labels";
import { byDay, canChange } from "./payments";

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
      soft: "bg-accentbg text-accenttx",
    },
    reserved: {
      text: "text-amber",
      fill: "bg-amber",
      soft: "bg-amberbg text-ambertx",
    },
    over: { text: "text-red", fill: "bg-red", soft: "bg-redbg text-redtx" },
    savings: {
      text: "text-blue",
      fill: "bg-blue",
      soft: "bg-bluebg text-blueink",
    },
    plain: { text: "text-ink", fill: "bg-muted", soft: "bg-card2 text-ink2" },
  };

/**
 * The stripes of a day that isn't complete, `width` pixels each. In CSS
 * colours, as Tailwind has no gradient like it.
 */
export const stripes = (
  width: number,
  light = "color-mix(in srgb, var(--color-muted) 40%, var(--color-card))",
  dark = "var(--color-line)",
): string =>
  `background: repeating-linear-gradient(135deg, ${light} 0 ${width}px, ${dark} ${width}px ${2 * width}px)`;

/**
 * The card's heading, with one short fact or a pill on the right.
 * `focusable` lets a link to the card move the focus here.
 */
export const cardTitle = (
  text: string,
  right: unknown = nothing,
  { focusable = false } = {},
): TemplateResult =>
  html`<div
    class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
  >
    <h2
      class="m-0 text-[15px] font-semibold text-ink2"
      tabindex=${focusable ? "-1" : nothing}
    >
      ${text}
    </h2>
    ${
      typeof right === "string"
        ? html`<span class="text-[14px] tabular-nums text-ink2">${right}</span>`
        : right
    }
  </div>`;

/** The heading of a card that is a page's main part, with a fact or an amount on the right. */
export const bigHeading = (
  text: string,
  right: string | TemplateResult = "",
): TemplateResult =>
  html`<div
    class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
  >
    <h2 class="m-0 text-[18px] font-bold leading-tight text-ink">${text}</h2>
    ${
      typeof right === "string" && right
        ? html`<span class="text-[14px] text-ink2">${right}</span>`
        : right
    }
  </div>`;

/** The large heading of a card that says its news in it. */
export const bigTitle = (text: string): TemplateResult =>
  html`<h2
    class="m-0 text-[24px] font-bold leading-[1.2] text-ink @[400px]:text-[26px]"
  >
    ${text}
  </h2>`;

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
      "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold",
      TONE[tone].soft,
    )}"
    >${text}</span
  >`;

/** The smaller line under a row's title. */
type Sub = string | TemplateResult;

/** A secondary action: a real button, 44 px high. */
export const actionButton = (
  label: string,
  onClick: (e: Event) => void,
  cls = "",
): TemplateResult =>
  html`<button
    type="button"
    class="${cx(
      "min-h-[var(--fib-hit)] rounded-[12px] border border-line bg-card2 text-[14px] font-semibold text-ink",
      // Three buttons beside each other bring their own padding.
      !cls.includes("px-") && "px-[18px]",
      pressable({ hover: "bright" }),
      cls,
    )}"
    @click=${onClick}
  >
    ${label}
  </button>`;

/** The one thing a window is for, like Save. */
export const primaryButton = (
  label: string,
  onClick: () => void,
  disabled = false,
): TemplateResult =>
  html`<button
    type="button"
    class="${cx(
      "min-h-[var(--fib-hit)] flex-1 rounded-[12px] border border-accent bg-accent px-[18px] text-[14px] font-semibold text-bg disabled:opacity-50",
      pressable({ hover: "bright" }),
    )}"
    ?disabled=${disabled}
    @click=${onClick}
  >
    ${label}
  </button>`;

/** A square button with only an icon; `onClick` null turns it off. */
export const iconButton = (
  name: IconName,
  label: string,
  onClick: (() => void) | null,
  size: "size-11" | "size-12" = "size-11",
): TemplateResult =>
  html`<button
    type="button"
    aria-label=${label}
    class="${cx(
      "grid shrink-0 place-items-center rounded-[12px] border border-line bg-card2 text-ink disabled:opacity-40",
      size,
      pressable({ hover: "bright" }),
    )}"
    ?disabled=${!onClick}
    @click=${() => onClick?.()}
  >
    ${icon(name)}
  </button>`;

/** One month at a time: its name between two arrows; null is the end. */
export const monthStepper = (
  hl: unknown,
  name: string,
  previous: (() => void) | null,
  next: (() => void) | null,
): TemplateResult =>
  html`<div class="flex items-center justify-between gap-2.5">
    ${iconButton("back", t(hl, "money.summary.previous"), previous)}
    <h3 class="m-0 text-center text-[18px] font-bold text-ink">${name}</h3>
    ${iconButton("open", t(hl, "money.summary.next"), next)}
  </div>`;

// Never `disabled`: that would take the focus away at the last one.
const periodArrow = (
  hl: unknown,
  name: IconName,
  label: string,
  onClick: (() => void) | null,
): TemplateResult =>
  html`<button
    type="button"
    aria-label=${t(hl, label)}
    aria-disabled=${onClick ? "false" : "true"}
    class="${cx(
      "grid size-12 shrink-0 place-items-center rounded-[14px] border border-line",
      onClick
        ? cx("bg-card2 text-ink", pressable({ hover: "bright" }))
        : "cursor-default bg-transparent text-line",
    )}"
    @click=${() => onClick?.()}
  >
    ${icon(name)}
  </button>`;

/** One pay period between two arrows: its dates and how long ago; null is the end. */
export const periodStepper = (
  hl: unknown,
  {
    dates,
    fullDates,
    which,
    earlier,
    later,
  }: {
    dates: string;
    /** The same with the years, for a screen reader. */
    fullDates: string;
    which: string;
    earlier: (() => void) | null;
    later: (() => void) | null;
  },
): TemplateResult =>
  html`<div class="flex items-center gap-2 @[400px]:gap-3">
    ${periodArrow(hl, "back", "money.period.earlier", earlier)}
    <div class="min-w-0 flex-1 text-center" aria-live="polite">
      <h2
        class="m-0 text-[18px] font-bold leading-tight text-ink @[340px]:text-[20px] @[720px]:text-[24px]"
      >
        <span class="block" aria-hidden="true">${dates}</span>
        <span class="sr-only">${fullDates}</span>
      </h2>
      ${
        which
          ? html`<p
              class="m-0 mt-0.5 text-[13px] leading-5 text-ink2 @[400px]:text-[14px]"
            >
              ${which}
            </p>`
          : ""
      }
    </div>
    ${periodArrow(hl, "open", "money.period.later", later)}
  </div>`;

export interface Chip<T extends string> {
  value: T;
  label: string;
}

/** Choices beside each other, wrapping to a next line. */
export const chips = <T extends string>(
  options: Chip<T>[],
  value: T | null,
  onSelect: (value: T) => void,
  label: string,
): TemplateResult =>
  html`<div class="flex flex-wrap gap-2" role="group" aria-label=${label}>
    ${options.map(
      (o) =>
        html`<button
          type="button"
          aria-pressed=${o.value === value ? "true" : "false"}
          class="${cx(
            "min-h-[var(--fib-hit)] cursor-pointer rounded-full border px-4 text-[14px] font-medium",
            o.value === value
              ? "border-accentline bg-accentbg text-ink"
              : "border-line bg-card2 text-ink2",
          )}"
          @click=${() => onSelect(o.value)}
        >
          ${o.label}
        </button>`,
    )}
  </div>`;

/** The search field of a list of payments. */
export const searchField = (
  hl: unknown,
  value: string,
  onInput: (text: string) => void,
): TemplateResult =>
  html`<label class="grid">
    <span class="sr-only">${t(hl, "money.transactions.search")}</span>
    <input
      type="search"
      class="h-11 w-full min-w-0 rounded-[12px] border border-muted bg-card2 px-3 text-[15px] text-ink placeholder:text-ink2"
      placeholder=${t(hl, "money.transactions.search_hint")}
      .value=${value}
      @input=${(e: Event) => onInput((e.target as HTMLInputElement).value)}
    />
  </label>`;

/** The search field of the payments since payday, with its icon. */
export const iconSearch = (
  hl: unknown,
  value: string,
  onInput: (text: string) => void,
): TemplateResult =>
  html`<label class="relative block">
    <span class="sr-only">${t(hl, "money.transactions.search")}</span>
    <span class="pointer-events-none absolute left-3.5 top-[15px] text-ink2"
      >${icon("search")}</span
    >
    <input
      type="search"
      class="h-12 w-full min-w-0 rounded-[14px] border border-muted bg-card pl-11 pr-3 text-[16px] text-ink placeholder:text-ink2"
      placeholder=${t(hl, "money.flow_list.search")}
      .value=${value}
      @input=${(e: Event) => onInput((e.target as HTMLInputElement).value)}
    />
  </label>`;

/** One line that says how it stands: fine, or what is wrong. */
export const notice = (
  text: string,
  tone: Tone,
  size: "text-[14px]" | "text-[15px]" = "text-[15px]",
): TemplateResult =>
  html`<p
    class="${cx("m-0 rounded-[12px] px-3.5 py-3 leading-normal", size, TONE[tone].soft)}"
    role="status"
  >
    ${text}
  </p>`;

// ---- rows -------------------------------------------------------------------

export interface RowOptions {
  /** The smaller line under the title. */
  sub?: Sub;
  /** The amount's text colour. */
  tone?: string;
  /**
   * What the row does: open something, or fold in place. "none" keeps the
   * room free, so the amounts of a list line up.
   */
  end?: "open" | "fold" | "unfold" | "none";
  onTap?: () => void;
}

/** A row in a window: a title and a smaller line, an amount right. */
export function row(
  title: string,
  value: string,
  { sub = "", tone = "text-ink", end, onTap }: RowOptions = {},
): TemplateResult {
  const cls =
    "flex min-h-[56px] w-full items-center gap-3 border-b border-line py-2 text-left last:border-b-0";
  const inner = html`<span class="min-w-0 flex-1">
      <span class="block truncate text-[15px] font-medium text-ink"
        >${title}</span
      >
      ${
        sub
          ? html`<span class="mt-0.5 block text-[13px] leading-snug text-ink2"
              >${sub}</span
            >`
          : ""
      }
    </span>
    <span
      class="${cx(
        "shrink-0 whitespace-nowrap text-[15px] font-semibold tabular-nums",
        tone,
      )}"
      >${value}</span
    >
    ${
      end
        ? html`<span class="flex w-[18px] shrink-0 justify-end text-ink2"
            >${end === "none" ? "" : icon(end)}</span
          >`
        : ""
    }`;
  if (!onTap) return html`<div class="${cls}">${inner}</div>`;
  const folds = end === "fold" || end === "unfold";
  return html`<button
    type="button"
    class="${cx(cls, pressable({ hover: "bright" }))}"
    aria-expanded=${folds ? String(end === "fold") : nothing}
    @click=${onTap}
  >
    ${inner}
  </button>`;
}

/**
 * Rows under their heading, with a total. `ends` when the rows have an end,
 * so the total stands above the amounts.
 */
export const rowSection = (
  title: string,
  total: string,
  rows: unknown,
  { tone = "text-ink2", ends = false } = {},
): TemplateResult =>
  html`<section class="grid grid-cols-1">
    <div
      class="${cx(
        "flex items-baseline justify-between gap-3 border-b border-line pb-2",
        ends && "pr-[30px]",
      )}"
    >
      ${sectionTitle(title)}
      ${
        total
          ? html`<span
              class="${cx("shrink-0 text-[15px] font-semibold tabular-nums", tone)}"
              >${total}</span
            >`
          : ""
      }
    </div>
    <div>${rows}</div>
  </section>`;

/** A one-line row on a card: a date, a name, a pill if any, an amount. */
export const lineRow = (
  when: string,
  title: string,
  value: string,
  onTap: () => void,
  { tone = "text-ink", mark = nothing }: { tone?: string; mark?: unknown } = {},
): TemplateResult =>
  html`<li class="border-b border-line last:border-b-0">
    <button
      type="button"
      class="${cx(
        "flex min-h-[48px] w-full items-center gap-3 border-0 bg-transparent p-0 text-left",
        pressable({ hover: "bright" }),
      )}"
      @click=${onTap}
    >
      <span class="w-14 shrink-0 text-[14px] text-ink2">${when}</span>
      <span class="min-w-0 flex-1 truncate text-[15px] font-medium text-ink"
        >${title}</span
      >
      ${mark}
      <span
        class="${cx(
          "shrink-0 whitespace-nowrap text-[15px] font-semibold tabular-nums",
          tone,
        )}"
        >${value}</span
      >
      ${icon("open", { cls: "text-ink2" })}
    </button>
  </li>`;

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

/**
 * A row's smaller line: a status, in its colour when it asks for
 * attention, then who it is for.
 */
export function subLine(status: string, tone: Tone, who?: string | null): Sub {
  if (!status || tone === "plain")
    return [status, who].filter(Boolean).join(", ");
  return html`<span class="${TONE[tone].text}">${status}</span
    >${who ? `, ${who}` : ""}`;
}

const PAYMENT_TONE: Record<TxKind, string> = {
  expense: "text-ink",
  income: "text-accent",
  reimbursement: "text-accent",
  transfer: "text-ink2",
};

/** What a payment was: its category, or for money in and moves the kind. */
export const paymentWhat = (hl: unknown, tx: TxItem): string =>
  tx.kind === "expense"
    ? categoryName(hl, tx.category_label ?? "") ||
      t(hl, "money.payments.no_category")
    : t(hl, `money.payments.kind.${tx.kind}`);

/**
 * One payment: its name, what it was and the account, the amount in cents.
 * `onTap` makes the row a button that opens something.
 */
export const paymentRow = (
  hl: unknown,
  tx: TxItem,
  { onTap }: Pick<RowOptions, "onTap"> = {},
): TemplateResult =>
  row(tx.title, signedEuros(hl, tx.amount, true), {
    sub: [paymentWhat(hl, tx), tx.account].filter(Boolean).join(", "),
    tone: PAYMENT_TONE[tx.kind],
    end: onTap ? "open" : "none",
    onTap,
  });

/**
 * Payments newest first, under a heading per day. `onChange` opens the
 * category of one, for the payments and people that may change it.
 */
export const paymentList = (
  hass: HomeAssistant | undefined,
  txs: TxItem[],
  onChange: (tx: TxItem) => void,
): TemplateResult =>
  html`<div>
    ${byDay(txs).map(
      ({ date, payments }) =>
        html`<section class="pt-3 first:pt-0">
          <h3
            class="m-0 border-b border-line pb-1.5 text-[13px] font-semibold text-ink2"
          >
            ${day(hass, date)}
          </h3>
          ${payments.map((tx) =>
            paymentRow(hass, tx, {
              onTap: canChange(hass, tx) ? () => onChange(tx) : undefined,
            }),
          )}
        </section>`,
    )}
  </div>`;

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

/** Grey blocks while the data loads. */
export const loadingState = (hl: unknown): TemplateResult =>
  html`<div class="grid content-start gap-3" role="status" aria-busy="true">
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
export const emptyState = (text: string): TemplateResult =>
  html`<div
    class="flex min-h-[96px] items-center justify-center px-4 text-center text-[15px] leading-normal text-ink2"
  >
    ${text}
  </div>`;

/** Something went wrong: what, and a button to try again. */
export const errorState = (
  hl: unknown,
  message: string,
  retry: () => void,
): TemplateResult =>
  html`<div
    class="flex min-h-[120px] flex-col items-center justify-center gap-3 text-center"
    role="alert"
  >
    <div class="text-[15px] leading-normal text-ink2">${message}</div>
    ${actionButton(t(hl, "money.state.retry"), retry)}
  </div>`;
