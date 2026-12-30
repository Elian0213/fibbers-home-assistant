import { html, nothing, type TemplateResult } from "lit";

import { cx } from "@/foundation/variants";
import "@shared/icon";

import { type } from "./type";

const BASE = `${type.button} flex min-w-0 cursor-pointer items-center justify-center rounded-box text-center hyphens-auto [overflow-wrap:anywhere] hover:brightness-110 active:brightness-90 disabled:cursor-default disabled:opacity-50 aria-disabled:cursor-default aria-disabled:opacity-50`;

const image = (icon: string): TemplateResult =>
  html`<fib-icon
    class="size-[22px] flex-none [--mdc-icon-size:22px]"
    icon=${icon}
  ></fib-icon>`;

interface ButtonOptions {
  /** The one thing a card or a window is for, like Save. */
  primary?: boolean;
  disabled?: boolean;
  /** Nothing more to do now, e.g. at the highest value. Unlike `disabled` it keeps the focus. */
  spent?: boolean;
  icon?: string;
  /** 56 px instead of 48. */
  tall?: boolean;
  /** Only a line around it: it shows more of what is above it. */
  outline?: boolean;
  /** Whether it's the one that is chosen. */
  pressed?: boolean;
  /** Sends the form it's in. */
  submit?: boolean;
  /** For a button with only a shape in it. */
  name?: string;
  /** Whether what it folds out is there. */
  expanded?: boolean;
  cls?: string;
}

/** A button. */
export const button = (
  label: unknown,
  onTap: () => void,
  {
    primary = false,
    disabled = false,
    spent = false,
    icon,
    tall = false,
    outline = false,
    submit = false,
    pressed,
    name,
    expanded,
    cls = "w-full",
  }: ButtonOptions = {},
): TemplateResult =>
  html`<button
    type=${submit ? "submit" : "button"}
    class=${cx(
      BASE,
      "gap-2 px-3",
      tall ? "min-h-[56px]" : "min-h-[48px]",
      primary && "bg-mint text-bg",
      outline && "border border-line bg-bg text-ink",
      !primary && !outline && "bg-card2 text-ink",
      cls,
    )}
    aria-label=${name ?? nothing}
    aria-pressed=${pressed === undefined ? nothing : String(pressed)}
    aria-expanded=${expanded === undefined ? nothing : String(expanded)}
    aria-disabled=${spent ? "true" : nothing}
    ?disabled=${disabled}
    @click=${spent ? nothing : onTap}
  >
    ${icon ? image(icon) : nothing} ${label}
  </button>`;

/** One of a few. */
export interface Option {
  label: string;
  icon?: string;
  /** Picked. Leave it out for one that only starts something. */
  on?: boolean;
  onTap: () => void;
}

interface ChoiceOptions {
  /** The columns, as classes. */
  grid?: string;
  /** What they are for, for a screen reader. */
  label?: string;
  /** The icon beside the word instead of above it, and 56 px high. */
  beside?: boolean;
  /** One more at the end, e.g. for the rest of them. */
  last?: TemplateResult;
}

/** Buttons next to each other of which one is picked. */
export const choice = (
  options: Option[],
  { grid = "grid-cols-3", label, beside = false, last }: ChoiceOptions = {},
): TemplateResult =>
  html`<div
    class="grid gap-2 ${grid}"
    role=${label ? "group" : nothing}
    aria-label=${label ?? nothing}
  >
    ${options.map(
      ({ label: text, icon, on, onTap }) =>
        html`<button
          type="button"
          class=${cx(
            BASE,
            "border",
            !beside && icon && "min-h-[76px] flex-col gap-1.5 px-1.5",
            !beside && !icon && "min-h-[48px] px-1.5",
            beside && "min-h-[56px] gap-2 px-3",
            on
              ? "border-mint bg-mintbg text-mint"
              : "border-transparent bg-card2 text-ink",
          )}
          aria-pressed=${on === undefined ? nothing : String(on)}
          @click=${onTap}
        >
          ${icon ? image(icon) : nothing} ${text}
        </button>`,
    )}
    ${last ?? nothing}
  </div>`;
