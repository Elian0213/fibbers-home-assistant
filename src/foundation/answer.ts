import { html, nothing, type TemplateResult } from "lit";

import { type } from "./type";

const TONES = {
  plain: "text-ink",
  good: "text-mint",
  over: "text-orange",
} as const;

/** What a window is about: the number, and one sentence that says what it means. */
export const answer = (
  number: string,
  means: string | undefined,
  tone: keyof typeof TONES = "plain",
): TemplateResult =>
  html`<div class="grid gap-2">
    <p class="${type.number} m-0 ${TONES[tone]} [overflow-wrap:anywhere]">
      ${number}
    </p>
    ${means ? html`<p class="${type.body} m-0 text-ink">${means}</p>` : nothing}
  </div>`;

/** The title of a part of a window, with a fact on the right. */
export const part = (title: string, right?: unknown): TemplateResult =>
  html`<h3
    class="m-0 flex flex-wrap items-baseline justify-between gap-x-3 text-body leading-[22px] font-bold text-ink"
  >
    <span>${title}</span>
    ${
      right
        ? html`<span class="${type.small} font-normal tabular-nums text-muted"
            >${right}</span
          >`
        : nothing
    }
  </h3>`;
