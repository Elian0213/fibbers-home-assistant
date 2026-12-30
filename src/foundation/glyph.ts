import { html, svg, type TemplateResult } from "lit";

const line = (d: string) => svg`<path
  d=${d}
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="square"
></path>`;
const solid = (d: string) => svg`<path d=${d} fill="currentColor"></path>`;

// Plain shapes for what a control does; the icon set is for what a row is about.
const SHAPES = {
  right: line("m9.5 5.5 6.5 6.5-6.5 6.5"),
  left: line("M14.5 5.5 8 12l6.5 6.5"),
  up: line("M5.5 14.5 12 8l6.5 6.5"),
  down: line("M5.5 9.5 12 16l6.5-6.5"),
  close: line("m6.5 6.5 11 11m0-11-11 11"),
  plus: line("M12 5.5v13M5.5 12h13"),
  minus: line("M5.5 12h13"),
  check: line("m5.5 12.5 4.5 4.5 8.5-9"),
  to: line("M4.5 12H19m-5.5-5.5L19 12l-5.5 5.5"),
  search: line("m16 16 4 4M5 11a6 6 0 1 0 12 0 6 6 0 0 0-12 0"),
  power: line("M12 3.5V11M7 6.7a7.7 7.7 0 1 0 10 0"),
  pause: solid("M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"),
  play: solid("M7.5 4.5v15L19.5 12z"),
  previous: solid("M5 5h2.6v14H5zM19 5v14L9 12z"),
  next: solid("M16.4 5H19v14h-2.6zM5 5v14l10-7z"),
  back: line("M19 12H5m5.5-5.5L5 12l5.5 5.5"),
  home: line("M4.5 11 12 4.5l7.5 6.5M6.5 9.5v9h11v-9M10 18.5v-5h4v5"),
  menu: line("M5 7.5h14M5 12h14M5 16.5h14"),
  keyboard: line(
    "M3.5 6.5h17v11h-17zM7 10h.1M10.3 10h.1M13.6 10h.1M17 10h.1M8 14h8",
  ),
  bolt: line("M13 3.5 5.5 13.5h6l-1 7 7.5-10h-6z"),
  sound: line("M4.5 9.5v5h3.5l4.5 3.5v-12L8 9.5zM16 9v6M19.5 7v10"),
  muted: line("M4.5 9.5v5h3.5l4.5 3.5v-12L8 9.5zM16 9.5l5 5m0-5-5 5"),
  in: line("M12 4.5V14m-4-3.7 4 4 4-4M5.5 19.5h13"),
  out: line("M12 14.5V5M8 8.7l4-4 4 4M5.5 19.5h13"),
  moved: line("M5 8.5h13m-3-3.2 3.2 3.2L15 11.7M19 16H6m3-3.2L5.8 16 9 19.2"),
  saved: solid(
    "M5 5h4v4H5zM5 10h4v4H5zM10 10h4v4h-4zM5 15h4v4H5zM10 15h4v4h-4zM15 15h4v4h-4z",
  ),
} as const;

export type Glyph = keyof typeof SHAPES;

/** A plain shape, in the color of the text around it. */
export const glyph = (shape: Glyph, size = 24): TemplateResult =>
  html`<svg
    width=${size}
    height=${size}
    viewBox="0 0 24 24"
    aria-hidden="true"
    class="flex-none"
  >
    ${SHAPES[shape]}
  </svg>`;
