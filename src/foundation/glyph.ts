import { html, svg, type TemplateResult } from "lit";

// Plain shapes where the icon set only has a two-tone one, which is too faint on a round button.
const SHAPES = {
  power: svg`<path
    d="M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
  ></path>`,
  pause: svg`<path
    d="M8.5 5.5v13M15.5 5.5v13"
    fill="none"
    stroke="currentColor"
    stroke-width="2.6"
    stroke-linecap="round"
  ></path>`,
  play: svg`<path
    d="M8 5.5v13l10.5-6.5z"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linejoin="round"
  ></path>`,
  previous: svg`<path
    d="M17.5 6v12L9 12zM6.5 6v12"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
  ></path>`,
  next: svg`<path
    d="M6.5 6v12l8.5-6zM17.5 6v12"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
  ></path>`,
};

/** A plain shape for a round button: power, and what a player does. */
export const glyph = (shape: keyof typeof SHAPES, size = 22): TemplateResult =>
  html`<svg
    width=${size}
    height=${size}
    viewBox="0 0 24 24"
    aria-hidden="true"
    class="flex-none"
  >
    ${SHAPES[shape]}
  </svg>`;
