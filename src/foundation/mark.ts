import { html, type TemplateResult } from "lit";

import { cx } from "@/foundation/variants";

import { glyph, type Glyph } from "./glyph";
import { type } from "./type";

/** A square of 40 px with an icon or a plain shape: what kind of thing it's about. */
export interface Mark {
  icon?: string;
  glyph?: Glyph;
  /** Money that came in is mint, savings are white, what you moved yourself is gray. */
  tone?: "in" | "saved" | "moved" | "attention";
}

const TONES = {
  in: "bg-mintbg text-mint",
  saved: "bg-ink text-bg",
  moved: "bg-card2 text-muted",
  attention: "bg-card2 text-orange",
} as const;

export const mark = ({ icon, glyph: shape, tone }: Mark): TemplateResult =>
  html`<span
    class=${cx(
      "flex size-10 flex-none items-center justify-center rounded-box",
      tone ? TONES[tone] : "bg-card2 text-ink",
    )}
    aria-hidden="true"
  >
    ${
      shape
        ? glyph(shape, 22)
        : html`<fib-icon
            class="size-[22px] [--mdc-icon-size:22px]"
            icon=${icon}
          ></fib-icon>`
    }
  </span>`;

/** The day of a row, in front of it: "7" over "Mar". */
export const dayMark = (
  day: string,
  month: string,
  late = false,
): TemplateResult =>
  html`<span
    class="flex h-11 w-10 flex-none flex-col items-center justify-center rounded-box bg-card2"
  >
    <b
      class="text-body leading-5 font-bold tabular-nums ${late ? "text-orange" : "text-ink"}"
      >${day}</b
    >
    <span class="${type.caption} leading-[14px] text-muted">${month}</span>
  </span>`;
