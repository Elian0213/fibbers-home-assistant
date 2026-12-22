/* ================================================================== *
 * page-spacing — the distance between the cards of a finance page. Home
 * Assistant puts the cards of a section 8 px apart and sections 24 px; here
 * both are 16 px, so a page is even and the title stands as far from the first
 * card everywhere. Set on the view while a finance title is on it, so other
 * pages keep their own.
 * ================================================================== */
import { injectStyle, removeStyle } from "@core/hui-inject";

const STYLE_ID = "fibbers-finance-spacing";

// hui-sections-view and hui-grid-section read these.
const CSS = `#view {
  --ha-view-sections-row-gap: 16px;
  --ha-section-grid-row-gap: 16px;
}`;

// Going to another finance page mounts its title before this one leaves.
let titles = 0;

/** A finance title is on the page: space its cards. */
export function spacePage(): void {
  titles += 1;
  if (titles === 1) injectStyle(STYLE_ID, () => CSS);
}

/** It left: back to Home Assistant's own spacing after the last one. */
export function releasePage(): void {
  titles = Math.max(0, titles - 1);
  if (!titles) removeStyle(STYLE_ID);
}
