/* ================================================================== *
 * page-spacing — the distance between the cards of a finance page. Home
 * Assistant puts the cards of a section 8 px apart and sections 24 px; here
 * both are 16 px, so a page is even and the title stands as far from the first
 * card everywhere. Set on the view while a finance title is on it, so other
 * pages keep their own. The Plan page has two columns, to put two cards beside
 * each other, and is as wide as the pages with three.
 * ================================================================== */
import { injectStyle, removeStyle } from "@core/hui-inject";

// hui-sections-view and hui-grid-section read these.
const EVERY = {
  id: "fibbers-finance-spacing",
  css: `#view {
  --ha-view-sections-row-gap: 16px;
  --ha-section-grid-row-gap: 16px;
}`,
};
const PLAN = {
  id: "fibbers-finance-plan",
  css: `#view {
  --ha-view-sections-column-max-width: 766px;
  --ha-section-grid-column-gap: 16px;
}`,
};

const stylesOf = (page: string | undefined): (typeof EVERY)[] =>
  page === "plan" ? [EVERY, PLAN] : [EVERY];

// Going to another finance page mounts its title before this one leaves.
const titles = new Map<string, number>();

/** The title of `page` is there: space its cards. */
export function spacePage(page?: string): void {
  stylesOf(page).forEach(({ id, css }) => {
    const count = (titles.get(id) ?? 0) + 1;
    titles.set(id, count);
    if (count === 1) injectStyle(id, () => css);
  });
}

/** It left: back to Home Assistant's own after the last one. */
export function releasePage(page?: string): void {
  stylesOf(page).forEach(({ id }) => {
    const count = Math.max(0, (titles.get(id) ?? 0) - 1);
    titles.set(id, count);
    if (!count) removeStyle(id);
  });
}
