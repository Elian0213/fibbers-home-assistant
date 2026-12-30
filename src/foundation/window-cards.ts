import { html, nothing, type TemplateResult } from "lit";
import { until } from "lit/directives/until.js";

import { ChildCards } from "@shared/child-cards";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import { openWindow, type WindowSpec } from "./window";
import { type } from "./type";

// On the cards themselves: each sets its own colors.
const RAISED = "[&_*]:[--color-card:var(--color-card2)]";

/** Cards under each other in a window. */
const cardsContent = (
  children: ChildCards,
  hass?: HomeAssistant,
  raised = false,
): TemplateResult =>
  html`<div class="grid grid-cols-1 gap-2.5 ${raised ? RAISED : ""}">
    ${until(
      children.ready.catch(
        () =>
          html`<p class="${type.small} text-muted">
            ${t(hass, "sheet.load_error")}
          </p>`,
      ),
      nothing,
    )}
  </div>`;

/** Open the window with these cards in it. */
export function openCards({
  cards,
  raised,
  ...spec
}: Omit<WindowSpec, "content" | "update"> & {
  cards: unknown[];
  /** Their surface is lighter than the window. */
  raised?: boolean;
}): void {
  const children = new ChildCards();
  children.hass = spec.hass;
  children.build(cards);
  openWindow({
    ...spec,
    content: cardsContent(children, spec.hass, raised),
    update: (hass) => {
      children.hass = hass;
    },
  });
}
