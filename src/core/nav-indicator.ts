/* The pill (.ind) that follows a finger from tab to tab. At rest it's under the active tab, unseen. */
import { here } from "@shared/util";

import type { Geo } from "@core/nav-geo";
import { activeIndex, bar } from "@core/nav-state";

export const pill = {
  dragging: false, // a horizontal tab-swipe is live — syncIndicator stands off
  ready: false, // first placement snaps; later route changes animate
};

/** The persistent tab row + pill, or null before the bar is built. */
export function barParts(): { tabs: HTMLElement; ind: HTMLElement } | null {
  const root = bar.host?.shadowRoot;
  const tabs = root?.querySelector<HTMLElement>(".tabs");
  const ind = root?.querySelector<HTMLElement>(".ind");
  return tabs && ind ? { tabs, ind } : null;
}

export const buttonList = (tabs: HTMLElement): HTMLElement[] =>
  Array.from(tabs.children) as HTMLElement[];

/**
 * Where tab `i`'s content pill sits, relative to the .bar padding box. The
 * button carries `relative` (for its badge), so its span's offsetLeft is
 * button-relative — sum button + span to land back in .bar coordinates, which
 * is the same origin the absolute .ind is positioned from.
 */
export function tabGeoAt(btns: HTMLElement[], i: number): Geo | null {
  const btn = btns[i];
  const sp = btn?.querySelector<HTMLElement>(".tabc");
  if (!btn || !sp) return null;
  return {
    x: btn.offsetLeft + sp.offsetLeft,
    y: btn.offsetTop + sp.offsetTop,
    w: sp.offsetWidth,
    h: sp.offsetHeight,
  };
}

/** Move/resize the pill to `g`. `animate:false` sets `transition:none` so the
 *  jump is instant (first paint, resize, per-frame drag); `true` falls back to
 *  the stylesheet transition (which reduced-motion users still get as none). */
export function placeInd(ind: HTMLElement, g: Geo, animate: boolean): void {
  const el = ind; // alias so mutations aren't flagged as param reassignment
  el.style.transition = animate ? "" : "none";
  el.style.width = `${g.w}px`;
  el.style.height = `${g.h}px`;
  el.style.transform = `translate(${g.x}px, ${g.y}px)`;
  el.style.opacity = "0"; // the swipe shows it
}

/**
 * Reposition the pill under the routed-active tab. Called after every renderBar
 * (animate) and on reflow (snap). No-ops mid-drag — the gesture owns the pill.
 */
export function syncIndicator(animate: boolean): void {
  if (pill.dragging) return;
  const p = barParts();
  if (!p) return;
  const btns = buttonList(p.tabs);
  const active = activeIndex(bar.config?.tabs || [], here());
  if (active < 0 || !btns.length) {
    p.ind.style.opacity = "0"; // no tab matches the route — hide the pill
    return;
  }
  const g = tabGeoAt(btns, active);
  if (!g) return;
  placeInd(p.ind, g, animate && pill.ready);
  pill.ready = true;
}
