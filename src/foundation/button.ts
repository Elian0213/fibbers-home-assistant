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
  /** For a button with only a shape in it. */
  name?: string;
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
    name,
    cls = "w-full",
  }: ButtonOptions = {},
): TemplateResult =>
  html`<button
    type="button"
    class=${cx(
      BASE,
      "gap-2 px-3",
      tall ? "min-h-[56px]" : "min-h-[48px]",
      primary ? "bg-mint text-bg" : "bg-card2 text-ink",
      cls,
    )}
    aria-label=${name ?? nothing}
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

const COLUMNS = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
} as const;

/** Buttons next to each other of which one is picked, with the icon above the word. */
export const choice = (
  options: Option[],
  { columns = 3, label }: { columns?: 2 | 3 | 4; label?: string } = {},
): TemplateResult =>
  html`<div
    class="grid gap-2 ${COLUMNS[columns]}"
    role=${label ? "group" : nothing}
    aria-label=${label ?? nothing}
  >
    ${options.map(
      ({ label: text, icon, on, onTap }) =>
        html`<button
          type="button"
          class=${cx(
            BASE,
            "border px-1.5",
            icon ? "min-h-[76px] flex-col gap-1.5" : "min-h-[48px]",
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
  </div>`;
