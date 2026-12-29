import { html, type TemplateResult } from "lit";

import { t } from "@shared/i18n";

import { button } from "./button";
import { glyph } from "./glyph";
import { type } from "./type";

interface StepperOptions {
  /** What it changes, for a screen reader. */
  name: string;
  /** The value in words, e.g. `20 min`. */
  text: string;
  less: () => void;
  more: () => void;
  /** It can't go lower, or higher. */
  atMin?: boolean;
  atMax?: boolean;
}

/** Minus, the value, plus. */
export const stepper = (
  hl: unknown,
  { name, text, less, more, atMin, atMax }: StepperOptions,
): TemplateResult =>
  html`<span
    class="flex flex-none items-center gap-2"
    role="group"
    aria-label=${name}
  >
    ${button(glyph("minus"), less, { name: t(hl, "common.less", { name }), disabled: atMin, cls: "w-12 px-0" })}
    <b
      class="${type.body} min-w-[58px] text-center font-bold tabular-nums"
      aria-live="polite"
      >${text}</b
    >
    ${button(glyph("plus"), more, { name: t(hl, "common.more", { name }), disabled: atMax, cls: "w-12 px-0" })}
  </span>`;
