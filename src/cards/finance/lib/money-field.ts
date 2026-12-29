/* An amount to type, between a minus and a plus button. */
import { html, type TemplateResult } from "lit";

import { button } from "@/foundation/button";
import { glyph } from "@/foundation/glyph";
import { cx } from "@/foundation/variants";

const STEP = 10;
// Longer amounts, like "€1,234.50", get a smaller size.
const LONG = 6;

export interface MoneyFieldOptions {
  /** The text in the field: what was typed, or the amount written out. */
  text: string;
  label: string;
  less: string;
  more: string;
  /** More than there is. */
  over?: boolean;
  onText: (text: string) => void;
  onStep: (by: number) => void;
  /** Leaving the field: write the amount out. */
  onBlur: () => void;
}

const step = (
  shape: "minus" | "plus",
  name: string,
  onTap: () => void,
): TemplateResult =>
  button(glyph(shape), onTap, { name, cls: "h-16 w-16 flex-none px-0" });

/** The field with its two buttons. */
export const moneyField = (o: MoneyFieldOptions): TemplateResult =>
  html`<div class="flex items-center gap-3">
    ${step("minus", o.less, () => o.onStep(-STEP))}
    <label class="min-w-0 flex-1">
      <span class="sr-only">${o.label}</span>
      <input
        type="text"
        inputmode="decimal"
        autocomplete="off"
        .value=${o.text}
        class="${cx(
          "h-16 w-full min-w-0 rounded-box border-0 bg-transparent p-0 text-center font-number tabular-nums",
          o.text.length > LONG ? "text-[36px]" : "text-[56px]",
          o.over ? "text-orange" : "text-ink",
        )}"
        @input=${(e: Event) => o.onText((e.target as HTMLInputElement).value)}
        @blur=${o.onBlur}
      />
    </label>
    ${step("plus", o.more, () => o.onStep(STEP))}
  </div>`;
