/* Amounts to compare: months and pay periods as bars. Every bar has its numbers as text beside it or in its label. */
import { html, type TemplateResult } from "lit";

import { t } from "@shared/i18n";
import { barChart, legend, type Fill } from "@/foundation/bars";

import type { UsualFlag } from "../bank-api";
import { compact, euros } from "./format";
import { sectionTitle } from "./parts";

/** One month or pay period in a row of bars. */
export interface PastBar {
  label: string;
  value: number;
  /** Above usual, for spending. */
  over: boolean;
  shown: boolean;
  /** What it is besides its amount, for a screen reader. */
  says?: string;
}

const ARROWS = { above: "\u2191", below: "\u2193", normal: "" };

/** "↑" or "↓" when a month was above or below usual. */
export const usualArrow = (flag: UsualFlag): string => ARROWS[flag ?? "normal"];

// Longer amounts don't fit above each other's bar on a phone.
const FULL_CHARS = 7;

/** The last months or pay periods, with a line at what is usual or needed. */
export function pastBars(
  hl: unknown,
  title: string,
  bars: PastBar[],
  {
    line,
    says = "money.strip.usual",
    fill,
    above = "",
    label = title,
  }: {
    /** Where the dashed line is, and the text that says what it stands for. */
    line: number | null;
    says?: string;
    /** The color of the one it is about. */
    fill: Fill;
    /** What an orange bar means, for a screen reader. */
    above?: string;
    /** What they are, when there is no title above them. */
    label?: string;
  },
): TemplateResult {
  const full = bars.map((b) => euros(hl, b.value));
  const short = full.some((text) => text.length > FULL_CHARS);
  const color = (b: PastBar): Fill => {
    if (b.over) return "orange";
    return b.shown ? fill : "bar2";
  };
  return html`<section class="grid grid-cols-1 gap-2.5">
    ${title ? sectionTitle(title) : ""}
    <ul class="sr-only" aria-label=${label}>
      ${bars.map(
        (b, i) =>
          html`<li>
            ${b.label}:
            ${[full[i], (b.over && above) || b.says].filter(Boolean).join(", ")}
          </li>`,
      )}
    </ul>
    ${barChart(
      bars.map((b, i) => ({
        label: b.label,
        value: b.value,
        text: short ? compact(hl, b.value) : full[i],
        fill: color(b),
        now: b.shown,
      })),
      { limit: line ?? undefined },
    )}
    ${line == null ? "" : legend(t(hl, says, { amount: euros(hl, line) }))}
  </section>`;
}
