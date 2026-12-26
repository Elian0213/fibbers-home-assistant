/* Hides the bar while the page scrolls down, and shows it again on the way up. */
import { bar } from "@core/nav-state";

// Named so it can be removed on detach (an inline closure couldn't be), and the
// options object is shared so add/remove match.
const AUTO_HIDE_OPTS: AddEventListenerOptions = {
  capture: true,
  passive: true,
};
function onScrollHide(e: Event): void {
  const y = (e.target as Element | null)?.scrollTop || 0;
  const dy = y - bar.lastScroll;
  if (Math.abs(dy) < 6) return;
  bar.lastScroll = y;
  const hide = dy > 0 && y > 40;
  if (hide !== bar.hidden && bar.host) {
    bar.hidden = hide;
    bar.host.setAttribute("data-hidden", String(hide));
  }
}
let autoHideBound = false;
export function enableAutoHide(): void {
  if (autoHideBound) return;
  autoHideBound = true;
  document.addEventListener("scroll", onScrollHide, AUTO_HIDE_OPTS);
}
export function disableAutoHide(): void {
  if (!autoHideBound) return;
  autoHideBound = false;
  document.removeEventListener("scroll", onScrollHide, AUTO_HIDE_OPTS);
}
