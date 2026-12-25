import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { property } from "lit/decorators.js";

import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import type { HomeAssistant } from "@/types/home-assistant";

import { openWindow, type WindowSpec } from "./window";

/**
 * What a window shows when it has states of its own: a Lit element that gets `hass` as long as the
 * window is open. A subclass draws `content()`, and `footer()` when a button has to stay in view.
 * It asks for its data in `connectedCallback` or later, so nothing is loaded before it opens.
 */
export abstract class WindowBody<C = unknown> extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  /** What it was opened with. */
  @property({ attribute: false }) config!: C;

  _theme = new ThemeController(this);

  static styles = [
    twSheet,
    css`
      /* As wide as the window, so the bar at the bottom reaches its edges. */
      :host {
        display: block;
        margin: 0 -16px;
        padding: 0 16px;
        /* Home Assistant's root font is 14 px, which would shrink every rem. */
        --spacing: 4px;
      }
      :is(button, input, [role="switch"], [role="slider"]):not(.sticky *) {
        scroll-margin-bottom: 96px;
      }
    `,
  ];

  protected abstract content(): unknown;

  /** What stays in view under the content, e.g. one button. */
  protected footer(): unknown {
    return null;
  }

  render(): TemplateResult {
    const footer = this.footer();
    return html`<div class="grid grid-cols-1 gap-5">
      ${this.content()}
      ${
        footer
          ? html`<div
              class="sticky bottom-[calc(-1*var(--window-end))] -mx-4 mb-[calc(-1*var(--window-end))] grid grid-cols-1 gap-2.5 border-t border-line bg-sheet px-4 pb-[var(--window-end)] pt-3"
            >
              ${footer}
            </div>`
          : nothing
      }
    </div>`;
  }
}

/**
 * Open the window with the body `tag` in it, a {@link WindowBody} that is registered with
 * `@registerElement`. From inside a window it goes a level deeper.
 */
export function openBody<C>(
  tag: string,
  config: C,
  spec: Omit<WindowSpec, "content" | "update">,
): void {
  const body = document.createElement(tag) as WindowBody<C>;
  body.config = config;
  body.hass = spec.hass;
  openWindow({
    ...spec,
    content: html`${body}`,
    update: (hass) => {
      body.hass = hass;
    },
  });
}
