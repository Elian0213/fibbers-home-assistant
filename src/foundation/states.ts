import { html, type TemplateResult } from "lit";

import { t } from "@shared/i18n";

import { button } from "./button";
import { line, tile } from "./row";
import { type } from "./type";

/** Grey blocks while the data loads. */
export const loading = (hl: unknown): TemplateResult =>
  html`<div class="grid content-start gap-3" role="status" aria-busy="true">
    <span class="sr-only">${t(hl, "common.loading")}</span>
    <div class="h-5 w-2/5 animate-pulse rounded-md bg-card2"></div>
    <div class="h-10 w-3/5 animate-pulse rounded-md bg-card2"></div>
    <div class="h-4 w-4/5 animate-pulse rounded-md bg-card2"></div>
  </div>`;

/** Nothing to show, in words. */
export const empty = (text: string): TemplateResult =>
  html`<p
    class="${type.body} m-0 flex min-h-[96px] items-center justify-center text-center text-ink2"
  >
    ${text}
  </p>`;

/** It couldn't be loaded: what, and a button to try again. */
export const failed = (
  hl: unknown,
  text: string,
  retry: () => void,
): TemplateResult =>
  html`<div
    class="grid justify-items-center gap-3 py-4 text-center"
    role="alert"
  >
    <p class="${type.body} m-0 text-ink2">${text}</p>
    ${button(t(hl, "common.retry"), retry, { cls: "" })}
  </div>`;

/**
 * The tile of a card whose entity doesn't exist: the id and the option it came from, so a typing
 * mistake is found where it was made.
 */
export const missing = (
  hl: unknown,
  entity: string,
  option: string,
  name = entity,
): TemplateResult =>
  tile(
    line({
      name,
      icon: "solar:danger-triangle-bold-duotone",
      offline: t(hl, "common.missing_entity", { entity, option }),
    }),
  );
