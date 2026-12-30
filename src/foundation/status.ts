import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";

import { button } from "./button";
import { line, surface } from "./row";

const LOOK = {
  empty: ["solar:checklist-minimalistic-bold-duotone", "text-muted"],
  good: ["solar:check-circle-bold-duotone", "text-mint"],
  offline: ["solar:plug-circle-bold-duotone", "text-orange"],
  error: ["solar:danger-triangle-bold-duotone", "text-orange"],
  bank: ["solar:card-bold-duotone", "text-orange"],
} as const;

/** What a {@link status} says. */
export type StatusOptions = {
  /** Without a surface: it's in a card or a window already. */
  within?: boolean;
} & (
  | { kind: "loading"; rows?: number }
  | {
      kind: keyof typeof LOOK;
      title: string;
      text?: string;
      /** What can be done about it: try again, or approve at the bank. */
      action?: { label?: string; run: () => void };
    }
);

const grayRow = html`<div
  class="flex min-h-[68px] animate-pulse items-center gap-3.5"
>
  <span class="size-[26px] flex-none rounded-inner bg-track"></span>
  <span class="grid flex-1 gap-2">
    <span class="h-3.5 w-[55%] rounded-inner bg-track"></span>
    <span class="h-3 w-[35%] rounded-inner bg-track"></span>
  </span>
  <span class="h-3.5 w-[60px] flex-none rounded-inner bg-track"></span>
</div>`;

/** The one row for a card or a window that has nothing to show, and why. */
export function status(hl: unknown, options: StatusOptions): TemplateResult {
  const wrap = (content: unknown, look?: "attention"): TemplateResult =>
    options.within ? html`<div>${content}</div>` : surface(content, { look });
  if (options.kind === "loading")
    return html`<div role="status" aria-busy="true">
      <span class="sr-only">${t(hl, "common.loading")}</span>
      ${wrap(Array.from({ length: options.rows ?? 1 }, () => grayRow))}
    </div>`;
  const { kind, title, text, action } = options;
  const [icon, tone] = LOOK[kind];
  const wrong = kind !== "empty" && kind !== "good";
  return html`<div role=${kind === "error" ? "alert" : "status"}>
    ${wrap(
      html`${line({
        name: title,
        icon,
        tone,
        second: wrong ? undefined : text,
        offline: wrong ? text : undefined,
      })}
      ${
        action
          ? html`<div class="pb-3">
              ${button(action.label ?? t(hl, "common.retry"), action.run, {
                primary: kind === "bank",
              })}
            </div>`
          : nothing
      }`,
      kind === "bank" ? "attention" : undefined,
    )}
  </div>`;
}

/**
 * For an entity that doesn't exist: the id and the option it came from, so a typing mistake is
 * found where it was made.
 */
export const missing = (
  hl: unknown,
  entity: string,
  option: string,
  title = entity,
): TemplateResult =>
  status(hl, {
    kind: "error",
    title,
    text: t(hl, "common.missing_entity", { entity, option }),
  });
