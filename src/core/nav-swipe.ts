/* Swipe between tabs: a horizontal drag on the bar scrubs the pill with the
 * finger, snaps to the nearest tab on release (or flicks one tab on a fast
 * throw), and navigates. Touch and mouse. */
import { RAIL_RUBBER, railTarget } from "@shared/slide-math";
import { norm, here, navigate, capturePointer } from "@shared/util";

import { interp, nearest, type Geo } from "@core/nav-geo";
import {
  barParts,
  buttonList,
  pill,
  placeInd,
  tabGeoAt,
} from "@core/nav-indicator";
import { activeIndex, bar } from "@core/nav-state";

const SQUISH_MAX = 0.08; // max horizontal stretch (scaleX − 1) toward a fast drag

// Keyboard parity with the swipe: Arrow Left/Right steps to the adjacent tab.
function wireArrows(tabsDiv: HTMLElement): void {
  tabsDiv.addEventListener("keydown", (e: KeyboardEvent) => {
    let dir = 0;
    if (e.key === "ArrowRight") dir = 1;
    else if (e.key === "ArrowLeft") dir = -1;
    if (!dir) return;
    const cfg = bar.config?.tabs || [];
    const btns = buttonList(tabsDiv);
    const cur = activeIndex(cfg, here());
    // On a page without a tab: from the one that has the focus.
    const from = cur < 0 ? btns.indexOf(e.target as HTMLElement) : cur;
    const next = Math.max(0, Math.min(btns.length - 1, from + dir));
    if (next === cur) return;
    e.preventDefault();
    btns[next]?.focus();
    const path = cfg[next]?.path;
    if (path && norm(path) !== here()) navigate(path);
  });
}

/**
 * Wire the horizontal swipe gesture, the drag-swallows-the-click guard, and
 * arrow-key tab nav onto the (persistent) bar. Called once from buildBar — the
 * bar/tabs elements survive Lit re-renders, so the listeners never re-bind.
 */
export function wireSwipe(barDiv: HTMLElement, tabsDiv: HTMLElement): void {
  let geo: Geo[] = []; // each tab's pill geometry, captured at drag start
  let pid = -1; // active pointerId (−1 = idle); one pointer owns the gesture
  let startIdx = 0; // active tab when the drag began
  let baseX = 0; // pill left-x at drag start
  let downX = 0; // pointer x at pointerdown (for slop + delta)
  let downY = 0; // pointer y at pointerdown (for the directional lock)
  let curIdx = 0; // tab the pill currently reads as (drives live recolour)
  let moved = false; // cleared slop AND locked horizontal (capture taken)
  let vx = 0; // last-sampled horizontal velocity (px/ms)
  let lastX = 0;
  let lastT = 0;
  let swallow = false; // swallow the click that follows a real drag
  let indEl: HTMLElement | null = null; // cached for the hot pointermove path

  // Live-recolour: the tab the pill is over reads accent, the rest ink2. Lit
  // overwrites this on the next renderBar, so it only needs to hold mid-drag.
  const paintActive = (i: number): void => {
    buttonList(tabsDiv).forEach((btn, k) => {
      const sp = btn.querySelector<HTMLElement>(".tabc");
      if (!sp) return;
      sp.classList.toggle("text-accent", k === i);
      sp.classList.toggle("text-ink2", k !== i);
    });
  };

  // Capture the pointer ONLY once a horizontal drag locks in — never on a plain
  // tap. Capturing on pointerdown (as a slider does) would retarget the trailing
  // click to the bar, so the tapped button's @click would never fire. A tap thus
  // takes no capture and keeps its native click (and keyboard Enter/Space); a
  // real drag captures on lock so the finger can leave the bar and still release.
  const onDown = (e: PointerEvent): void => {
    if (pid !== -1) return; // one pointer owns the gesture; ignore extra fingers
    const cfg = bar.config?.tabs || [];
    if (cfg.length < 2) return; // nothing to swipe — taps still work natively
    const btns = buttonList(tabsDiv);
    const g = btns.map((_, i) => tabGeoAt(btns, i));
    if (g.some((x) => !x)) return;
    geo = g as Geo[];
    const active = activeIndex(cfg, here());
    // On a page without a tab: from the one under the finger.
    startIdx =
      active < 0
        ? Math.max(
            0,
            btns.findIndex((b) => b.contains(e.target as Node)),
          )
        : active;
    curIdx = startIdx;
    baseX = geo[startIdx].x;
    pid = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    moved = false;
    swallow = false; // clear any stale swallow from a drag that fired no click
    vx = 0;
    lastX = e.clientX;
    lastT = e.timeStamp;
    indEl = barParts()?.ind || null;
  };

  const onMove = (e: PointerEvent): void => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    if (!moved) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return; // sub-slop: not a drag yet
      // Directional lock: a mostly-vertical first move isn't a tab swipe — drop
      // the gesture so it stays a tap (or does nothing). The bar owns its
      // touch-action, so there's no native scroll to hand back; no capture yet.
      if (Math.abs(dy) > Math.abs(dx)) {
        pid = -1;
        return;
      }
      moved = true;
      pill.dragging = true;
      // Capture only for MOUSE. Touch/pen give the pointerdown target (the tab
      // button) IMPLICIT pointer capture (W3C spec), so every later event
      // retargets to the button and still bubbles through this bar — the drag
      // keeps flowing even off the bar, no capture needed. Stealing that capture
      // here fired a bubbling lostpointercapture from the button into our own
      // cancel handler (killing the swipe ~10px in on every touchscreen), and
      // WebKit is buggy about mid-gesture child→ancestor transfers anyway.
      if (e.pointerType === "mouse") capturePointer(barDiv, e.pointerId);
      if (indEl) {
        indEl.style.transition = "none"; // follow the finger 1:1
        indEl.style.opacity = "1"; // reveal the pill even if no tab was active
      }
      buttonList(tabsDiv).forEach((b) => b.removeAttribute("data-pressed"));
    }
    const dt = e.timeStamp - lastT;
    if (dt > 0) {
      vx = (e.clientX - lastX) / dt;
      lastX = e.clientX;
      lastT = e.timeStamp;
    }
    let x = baseX + dx;
    const minX = geo[0].x;
    const maxX = geo[geo.length - 1].x;
    if (x < minX) x = minX - (minX - x) * RAIL_RUBBER;
    else if (x > maxX) x = maxX + (x - maxX) * RAIL_RUBBER;
    if (indEl) {
      const g = interp(geo, x);
      // squish: stretch a touch in the direction of a fast drag; on release
      // placeInd drops the scale and the settle transition springs it back
      const squish = 1 + Math.min(SQUISH_MAX, Math.abs(vx) * 0.04);
      indEl.style.width = `${g.w}px`;
      indEl.style.height = `${g.h}px`;
      indEl.style.transform = `translate(${g.x}px, ${g.y}px) scaleX(${squish})`;
    }
    const ni = nearest(geo, x);
    if (ni !== curIdx) {
      curIdx = ni;
      paintActive(ni);
    }
  };

  const onUp = (e: PointerEvent): void => {
    if (e.pointerId !== pid) return;
    const wasMoved = moved;
    pid = -1;
    moved = false;
    pill.dragging = false;
    buttonList(tabsDiv).forEach((b) => b.removeAttribute("data-pressed"));
    if (!wasMoved) return; // a stationary tap — let the button's @click navigate
    swallow = true; // a real drag: eat the trailing synthetic click
    const target = railTarget(
      nearest(geo, baseX + (e.clientX - downX)),
      startIdx,
      geo.length,
      vx,
      e.timeStamp - lastT,
    );
    const g = tabGeoAt(buttonList(tabsDiv), target);
    if (indEl && g) placeInd(indEl, g, true); // settle with the CSS transition
    // no paintActive here: a real move re-navigates (renderBar repaints), and a
    // snap-back target is the tab the last pointermove already painted.
    const path = (bar.config?.tabs || [])[target]?.path;
    if (path && norm(path) !== here()) navigate(path);
  };

  // pointercancel (browser stole the gesture) and the post-release
  // lostpointercapture both land here; the latter no-ops because pid is already
  // −1 after onUp.
  const onCancel = (e: PointerEvent): void => {
    if (e.pointerId !== pid) return;
    pid = -1;
    moved = false;
    pill.dragging = false;
    buttonList(tabsDiv).forEach((b) => b.removeAttribute("data-pressed"));
  };

  barDiv.addEventListener("pointerdown", onDown);
  barDiv.addEventListener("pointermove", onMove);
  barDiv.addEventListener("pointerup", onUp);
  barDiv.addEventListener("pointercancel", onCancel);
  // lostpointercapture BUBBLES — a tab button releasing its implicit touch
  // capture (tap release, or a handoff) reaches this listener too. That's not
  // our loss: only the bar itself losing capture (a genuine mid-drag mouse
  // capture loss) cancels the gesture.
  barDiv.addEventListener("lostpointercapture", (e: PointerEvent) => {
    if (e.target !== barDiv) return;
    onCancel(e);
  });
  // A drag past the slop swallows the click it would otherwise fire on whatever
  // button ends up under the pointer (mirrors the drag in shared/gestures).
  barDiv.addEventListener(
    "click",
    (e) => {
      if (!swallow) return;
      e.stopPropagation();
      e.preventDefault();
      swallow = false;
    },
    true, // capture: run before the button's own @click
  );
  wireArrows(tabsDiv);
}
