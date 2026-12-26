import { html, type TemplateResult } from "lit";

import { cx } from "@/foundation/variants";

import { type } from "./type";

/** A button, 48 px high. `primary` is the one thing a window is for, like Save. */
export const button = (
  label: unknown,
  onTap: () => void,
  { primary = false, disabled = false, cls = "w-full" } = {},
): TemplateResult =>
  html`<button
    type="button"
    class=${cx(
      type.small,
      "min-h-[48px] cursor-pointer rounded-[14px] border px-4 font-semibold hover:brightness-110 disabled:cursor-default disabled:opacity-60",
      primary
        ? "border-accent bg-accent text-bg"
        : "border-line bg-card2 text-ink",
      cls,
    )}
    ?disabled=${disabled}
    @click=${onTap}
  >
    ${label}
  </button>`;
