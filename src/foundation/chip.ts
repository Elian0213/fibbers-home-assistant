import { html, nothing, type TemplateResult } from "lit";

import { cx } from "@/foundation/variants";
import "@shared/icon";

import { type } from "./type";

const TONES = {
  accent: "border-accent bg-accentbg text-accenttx",
  blue: "border-blueline bg-bluebg text-blueink",
} as const;

/** What a {@link chip} shows. */
interface ChipOptions {
  label: string;
  icon?: string;
  /** Picked, or what it stands for is on. Leave it out when that means nothing here. */
  on?: boolean;
  tone?: keyof typeof TONES;
  /** For a chip without a label. */
  name?: string;
  /** Without it there is nothing to tap. */
  onTap?: () => void;
  disabled?: boolean;
}

/** A chip, 44 px high. Put them in {@link chipRow}. */
export function chip({
  label,
  icon,
  on,
  tone = "accent",
  name,
  onTap,
  disabled = false,
}: ChipOptions): TemplateResult {
  const look = cx(
    "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full border px-4 py-1 text-left font-semibold [overflow-wrap:anywhere]",
    type.small,
    on ? TONES[tone] : "border-line bg-card2 text-ink",
  );
  const inner = html`${
    icon
      ? html`<fib-icon
          class="h-[18px] w-[18px] flex-none [--mdc-icon-size:18px]"
          icon=${icon}
        ></fib-icon>`
      : nothing
  }${label ? html`<span class="min-w-0">${label}</span>` : nothing}`;
  if (!onTap) return html`<span class=${look}>${inner}</span>`;
  return html`<button
    type="button"
    class="${look} cursor-pointer hover:brightness-110 disabled:cursor-default disabled:opacity-60"
    aria-label=${label ? nothing : (name ?? nothing)}
    aria-pressed=${on === undefined ? nothing : String(on)}
    ?disabled=${disabled}
    @click=${onTap}
  >
    ${inner}
  </button>`;
}

/** Chips next to each other, on as many lines as they need. */
export const chipRow = (chips: TemplateResult[]): TemplateResult =>
  html`<div class="flex flex-wrap gap-2">${chips}</div>`;
