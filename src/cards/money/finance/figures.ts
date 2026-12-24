/* ================================================================== *
 * figures — amounts to compare: figures beside each other, shares of a
 * whole in one bar, a filled bar, and months as bars. Every bar has its
 * numbers as text beside it or in its label.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import type { UsualFlag } from "../bank-api";
import { compact, euros } from "./format";
import { icon } from "./icons";
import { sectionTitle, TONE, usualTone } from "./parts";

/** A name and an amount; a button when it opens something. */
export interface Figure {
  label: string;
  value: string;
  /** The amount's text colour. */
  tone?: string;
  /** The fill of its share in the bar above, as a dot. */
  dot?: string;
  onTap?: () => void;
}

function figure(f: Figure, i: number): TemplateResult {
  const cls = cx(
    "flex w-full min-w-0 flex-col gap-1 border-0 bg-transparent px-0 py-3 text-left @[720px]:py-1",
    i ? "@[720px]:px-6" : "@[720px]:pr-6",
  );
  const inner = html`<span
      class="flex w-full items-center gap-2 text-[14px] text-ink2"
    >
      ${
        f.dot
          ? html`<span
              class="${cx("size-3 shrink-0 rounded-full", f.dot)}"
              aria-hidden="true"
            ></span>`
          : ""
      }
      <span class="min-w-0 flex-1 truncate">${f.label}</span>
      ${f.onTap ? icon("open", { size: 16, cls: "text-ink2" }) : ""}
    </span>
    <span
      class="${cx(
        "block whitespace-nowrap text-[24px] font-bold leading-tight tabular-nums @[720px]:text-[32px]",
        f.tone ?? "text-ink",
      )}"
      >${f.value}</span
    >`;
  return html`<li
    class="${cx(
      "min-w-0 border-line @[720px]:border-t-0 @[720px]:border-l @[720px]:first:border-l-0",
      i > 1 && "border-t",
    )}"
  >
    ${
      f.onTap
        ? html`<button
            type="button"
            class="${cx(cls, pressable({ hover: "bright" }))}"
            @click=${f.onTap}
          >
            ${inner}
          </button>`
        : html`<div class="${cls}">${inner}</div>`
    }
  </li>`;
}

/** Figures divided by lines: two beside each other on a phone. */
export const figures = (items: Figure[]): TemplateResult =>
  html`<ul
    class="m-0 grid list-none grid-cols-2 gap-x-6 p-0 @[720px]:grid-cols-4 @[720px]:gap-x-0"
  >
    ${items.map(figure)}
  </ul>`;

/** Shares of a whole as one thin bar; a share of nothing is left out. */
export const shareBar = (
  shares: { value: number; fill: string }[],
  label?: string,
): TemplateResult =>
  html`<div
    class="flex h-3 gap-1 overflow-hidden rounded-full"
    role=${label ? "img" : nothing}
    aria-label=${label ?? nothing}
    aria-hidden=${label ? nothing : "true"}
  >
    ${shares
      .filter((s) => s.value > 0)
      .map(
        (s) =>
          html`<span class="${s.fill}" style="flex: ${s.value} 1 0"></span>`,
      )}
  </div>`;

/** A bar filled for a `share` from 0 to 1. */
export const bar = (
  share: number,
  fill: string,
  height = "h-2.5",
): TemplateResult =>
  html`<span
    class="${cx("block overflow-hidden rounded-full bg-track", height)}"
    aria-hidden="true"
    ><span
      class="${cx("block h-full rounded-full", fill)}"
      style="width: ${100 * Math.min(1, Math.max(0, share))}%"
    ></span
  ></span>`;

/** One month in a row of bars. */
export interface MonthBar {
  label: string;
  value: number;
  flag: UsualFlag;
  selected: boolean;
  /** Still running: lighter, and not judged. */
  partial: boolean;
}

const BAR_PX = 96;

const ARROWS = { above: "\u2191", below: "\u2193", normal: "" };

/** "↑" or "↓" when a month was above or below usual. */
export const usualArrow = (flag: UsualFlag): string => ARROWS[flag ?? "normal"];

function monthBar(
  hl: unknown,
  m: MonthBar,
  top: number,
  moreIsGood: boolean,
): TemplateResult {
  return html`<div
    class="${cx(
      "flex min-w-0 flex-col items-center gap-1.5 rounded-[12px] border px-0.5 py-2 text-ink",
      m.selected ? "border-accentline bg-accentbg" : "border-transparent",
    )}"
  >
    <span class="whitespace-nowrap text-[12px] font-semibold tabular-nums"
      >${
        m.value > 0 ? `${usualArrow(m.flag)}${compact(hl, m.value)}` : "\u2013"
      }</span
    >
    <span class="flex h-[96px] w-3/5 max-w-[28px] items-end">
      <span
        class="${cx(
          "block w-full rounded-md",
          TONE[usualTone(m.flag, moreIsGood)].fill,
          m.partial && "opacity-50",
        )}"
        style="height: ${Math.max(2, (BAR_PX * m.value) / top)}px"
      ></span>
    </span>
    <span
      class="${cx(
        "text-[12px]",
        m.selected ? "font-semibold text-ink" : "text-ink2",
      )}"
      >${m.label}</span
    >
  </div>`;
}

/** One pay period in a row of bars. */
export interface PeriodBar {
  label: string;
  value: number;
  /** Above usual: red, with an arrow. */
  over: boolean;
  shown: boolean;
}

// Amounts longer than this don't fit beside each other on a phone.
const FULL_CHARS = 7;

function periodBar(p: PeriodBar, text: string, top: number): TemplateResult {
  return html`<li
    class="${cx(
      "flex min-w-0 flex-col items-center gap-1.5 rounded-[14px] border px-0.5 py-2 text-ink",
      p.shown ? "border-blue bg-bluebg" : "border-transparent",
    )}"
    aria-current=${p.shown ? "true" : nothing}
  >
    <span
      class="whitespace-nowrap text-[12px] font-semibold tabular-nums @[340px]:text-[13px]"
      >${text}</span
    >
    <span class="flex h-[96px] w-1/2 max-w-[28px] items-end" aria-hidden="true">
      <span
        class="${cx("block w-full rounded-md", p.over ? "bg-red" : "bg-muted")}"
        style="height: ${Math.max(2, (BAR_PX * p.value) / top)}px"
      ></span>
    </span>
    <span
      class="${cx(
        "whitespace-nowrap text-[13px]",
        p.shown ? "font-semibold text-ink" : "text-ink2",
      )}"
      >${p.label}</span
    >
  </li>`;
}

/** Six pay periods as bars, the one of the window marked. */
export function periodBars(
  hl: unknown,
  usual: number | null,
  bars: PeriodBar[],
): TemplateResult {
  const top = Math.max(1, ...bars.map((b) => b.value));
  const arrow = (b: PeriodBar): string => usualArrow(b.over ? "above" : null);
  const full = bars.map((b) => `${arrow(b)}${euros(hl, b.value)}`);
  const short = full.some((text) => text.length > FULL_CHARS);
  return html`<section class="grid grid-cols-1">
    <div class="flex items-baseline justify-between gap-3">
      ${sectionTitle(t(hl, "money.strip.last_six_period"))}
      ${
        usual == null
          ? ""
          : html`<span class="text-[14px] text-ink2"
              >${t(hl, "money.strip.usually", { amount: euros(hl, usual) })}</span
            >`
      }
    </div>
    <ol
      class="m-0 grid list-none gap-1 p-0 pt-2"
      style="grid-template-columns: repeat(${bars.length}, minmax(0, 1fr))"
    >
      ${bars.map((b, i) =>
        periodBar(
          b,
          short ? `${arrow(b)}${compact(hl, b.value)}` : full[i],
          top,
        ),
      )}
    </ol>
  </section>`;
}

/** The last months as bars, next to the usual month. */
export function monthBars(
  hl: unknown,
  usual: number,
  months: MonthBar[],
  /** More than usual is good for income, bad for spending. */
  moreIsGood = false,
): TemplateResult {
  const top = Math.max(1, ...months.map((m) => m.value));
  return html`<section class="grid grid-cols-1">
    <div class="flex items-baseline justify-between gap-3">
      ${sectionTitle(t(hl, "money.strip.last_six"))}
      <span class="text-[14px] text-ink2"
        >${t(hl, "money.strip.usually", { amount: euros(hl, usual) })}</span
      >
    </div>
    <div class="pt-2">
      <div
        class="grid gap-1"
        style="grid-template-columns: repeat(${months.length}, minmax(0, 1fr))"
      >
        ${months.map((m) => monthBar(hl, m, top, moreIsGood))}
      </div>
    </div>
  </section>`;
}
