import { html, nothing, type TemplateResult } from "lit";

import { cx, pressable } from "@/foundation/variants";

export interface Tab<T extends string> {
  value: T;
  label: string;
  /** What it comes to. */
  amount?: string;
  tone?: string;
}

/** What a list shows, one of a few beside each other, with what each comes to. */
export const tabs = <T extends string>(
  options: Tab<T>[],
  value: T,
  onSelect: (value: T) => void,
  label: string,
): TemplateResult =>
  html`<div
    class="grid gap-1.5 @[370px]:gap-2"
    style="grid-template-columns: repeat(${options.length}, minmax(0, 1fr))"
    role="group"
    aria-label=${label}
  >
    ${options.map(
      (o) =>
        html`<button
          type="button"
          aria-pressed=${String(o.value === value)}
          class="${cx(
            "min-w-0 rounded-box border-2 bg-card2 px-2 py-1.5 text-left text-ink @[370px]:px-2.5",
            options.some((other) => other.amount)
              ? "min-h-[60px]"
              : "min-h-12 text-center",
            o.value === value ? "border-mint" : "border-transparent",
            pressable({ hover: "bright" }),
          )}"
          @click=${() => onSelect(o.value)}
        >
          <span
            class="${cx("block text-small leading-5", !o.amount && "font-bold")}"
            >${o.label}</span
          >
          ${
            o.amount
              ? html`<b
                  class="${cx(
                    "block whitespace-nowrap text-[13px] font-semibold leading-5 tracking-[-0.02em] tabular-nums @[370px]:text-[15px]",
                    o.tone,
                  )}"
                  >${o.amount}</b
                >`
              : nothing
          }
        </button>`,
    )}
  </div>`;
