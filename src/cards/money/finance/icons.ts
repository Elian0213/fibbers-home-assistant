/* ================================================================== *
 * icons — the line icons of the finance cards and windows, each a path on
 * a 24 px grid. The text or label beside an icon says what it means.
 * ================================================================== */
import { html, svg, type TemplateResult } from "lit";

import { cx } from "@shared/variants";

export const ICON = {
  open: "M9 6l6 6-6 6",
  forward: "M5 6l6 6-6 6M12 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  fold: "M6 15l6-6 6 6",
  unfold: "M6 9l6 6 6-6",
  arrow: "M4 12h15M13 6l6 6-6 6",
  check: "M5 12l5 5 9-10",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  toSavings: "M12 3v12M7 10l5 5 5-5M4 20h16",
  fromSavings: "M12 15V3M7 8l5-5 5 5M4 20h16",
  clock: "M12 4a8 8 0 1 1 0 16a8 8 0 0 1 0-16M12 8v4l2.5 2",
  warning: "M12 4l9 16H3zM12 10v4M12 17v.01",
  question:
    "M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.7M12 17v.01M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18",
  search: "M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14M16.5 16.5L21 21",
  minus: "M6 12h12",
  plus: "M6 12h12M12 6v12",
} as const;

export type IconName = keyof typeof ICON;

/** An icon, hidden from screen readers. */
export const icon = (
  name: IconName,
  { size = 18, stroke = 2.4, cls = "" } = {},
): TemplateResult =>
  html`<svg
    width=${size}
    height=${size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width=${stroke}
    stroke-linecap="round"
    stroke-linejoin="round"
    class="${cx("shrink-0", cls)}"
    aria-hidden="true"
  >
    ${svg`<path d=${ICON[name]}></path>`}
  </svg>`;
