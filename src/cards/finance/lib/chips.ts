import { html, type TemplateResult } from "lit";

import { chip } from "@/foundation/chip";

export interface Chip<T extends string> {
  value: T;
  label: string;
}

/** Choices beside each other, wrapping to a next line. */
export const chips = <T extends string>(
  options: Chip<T>[],
  value: T | null,
  onSelect: (value: T) => void,
  label: string,
): TemplateResult =>
  html`<div class="flex flex-wrap gap-2" role="group" aria-label=${label}>
    ${options.map((o) =>
      chip({
        label: o.label,
        on: o.value === value,
        onTap: () => onSelect(o.value),
      }),
    )}
  </div>`;
