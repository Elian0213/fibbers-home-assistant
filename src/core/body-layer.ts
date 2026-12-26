/* The singleton bottom nav bar (reference-counted across cards). Rendered into
 * document.body so position:fixed pins to the viewport, not Lovelace's transformed
 * container. The iOS-tuned container CSS is load-bearing. */
import { render, html, nothing, type LitElement } from "lit";

import { type } from "@/foundation/type";
import { reflectTheme } from "@shared/theme-host";
import { T } from "@shared/tokens";
import { twSheet } from "@shared/tw";
import { norm, here, navigate } from "@shared/util";

import {
  setTabHiding,
  removeTabHiding,
  type TabHideMode,
} from "@core/hide-tabs";
import { enableMoreInfo, disableMoreInfo } from "@core/more-info";
import { disableAutoHide, enableAutoHide } from "@core/nav-autohide";
import { pill, syncIndicator } from "@core/nav-indicator";
import { scheduleInset, stopInset, syncSidebarInset } from "@core/nav-inset";
import { nav, registerTabs, startNav, stopNav } from "@core/nav-stack";
import {
  activeIndex,
  bar,
  type NavBadge,
  type NavConfig,
} from "@core/nav-state";
import { wireSwipe } from "@core/nav-swipe";
import { applyTheme, removeTheme } from "@core/theme";
import { setViewReserve, removeViewReserve } from "@core/view-reserve";
import "@shared/icon";

export type { NavConfig };

/* load-bearing container CSS (see file header) — buttons are Tailwind */
const HOST_CSS = `
  :host {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 6; display: block;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none; user-select: none;
    touch-action: manipulation;
    transition: transform .22s ease;
  }
  :host([data-hidden="true"]) { transform: translateY(110%); }
  @media (prefers-reduced-motion: reduce) { :host { transition: none; } }
  .bar {
    position: relative;
    background: var(--color-nav, ${T.nav});
    border-top: 1px solid var(--color-line, ${T.line});
    padding: 7px 6px calc(9px + env(safe-area-inset-bottom, 0px));
    box-shadow: 0 60px 0 60px var(--color-nav, ${T.nav});
    transform: translateZ(0);
    /* the bar owns its touch gestures: a horizontal drag scrubs between tabs.
       none, NOT pan-y — on iOS pan-y lets the browser directional-lock a
       slightly-off-axis drag and pointercancel it ~10px in, killing the swipe
       under the finger. Matches every other Fibbers drag surface (shared/gestures.ts). */
    touch-action: none;
  }
  /* desktop sidebar inset: drop the 60px horizontal spread so the overscroll
     floor never bleeds a nav-coloured slab over the sidebar */
  :host([data-inset="true"]) .bar { box-shadow: 0 60px 0 0 var(--color-nav, ${T.nav}); }
  .tabs { display: flex; align-items: stretch; gap: 2px; }
  /* the tab buttons pick up the shadow's global button{touch-action:manipulation}
     — override so a touch landing on a button doesn't re-enable panning and
     re-trigger the iOS pointercancel (none keeps taps instant, no 300ms delay). */
  .tabs button { touch-action: none; }
  /* the single soft-green focus pill that glides to the active tab.
     z-index:-1 tucks it behind the icons/labels but above the bar fill. */
  .ind {
    position: absolute; left: 0; top: 0; z-index: -1;
    border-radius: 9px;
    /* the pill tints from the live theme accent, so it tracks light/dark like
       every card instead of a hard-coded green wash */
    background: color-mix(in srgb, var(--color-accent, ${T.accent}) 12%, transparent);
    opacity: 0;
    pointer-events: none;
    transform-origin: center;
    will-change: transform, width;
    transition:
      transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      width 0.28s cubic-bezier(0.22, 1, 0.36, 1);
  }
  @media (prefers-reduced-motion: reduce) {
    .ind { transition: none; }
  }
`;
const hostSheet = new CSSStyleSheet();
hostSheet.replaceSync(HOST_CSS);

// Reserve bottom space on the view so the bar never covers the last card.
// `reserve` is an absolute override (as before); otherwise it's the measured bar
// height plus the room above it and optional `extra_bottom` breathing room. `offset_bottom` (which
// lifts the bar off the viewport floor) is added on top either way.
const ROOM = 16;
function syncViewReserve(): void {
  const cfg: NavConfig = bar.config || {};
  const offset = Number(cfg.offset_bottom) || 0;
  const extra = Number(cfg.extra_bottom) || 0;
  const base =
    cfg.reserve != null
      ? Number(cfg.reserve)
      : (bar.height || 74) + ROOM + extra;
  setViewReserve(base + offset);
}

/**
 * Re-measure the bar's rendered height and re-reserve view space when it changes.
 * The 0.5px threshold avoids thrashing the reserve on sub-pixel layout jitter.
 */
function measureBar(): void {
  if (!bar.host) return;
  const div = bar.host.shadowRoot!.querySelector(".bar");
  const h = div ? div.getBoundingClientRect().height : 0;
  if (h && Math.abs(h - bar.height) > 0.5) {
    bar.height = h;
    syncViewReserve();
  }
}

let barRO: ResizeObserver | null = null;

// Named module-level handlers so re-adding on a rebuild is a no-op (the browser
// dedupes identical type+listener+options) — an anonymous closure would leak one
// listener per attach/detach cycle.
const onOrientationChange = (): void => {
  setTimeout(measureBar, 250);
  scheduleInset();
};
const onResizeInset = (): void => scheduleInset();

function badgeActive(badge: NavBadge, hass: typeof nav.hassRef): boolean {
  const st = hass && hass.states[badge.entity];
  if (!st) return false;
  if (badge.when) return st.state === badge.when;
  return !["off", "unavailable", "unknown"].includes(st.state);
}

const press = (e: Event, on: boolean): void => {
  const target = e.currentTarget as HTMLElement;
  if (on) target.setAttribute("data-pressed", "true");
  else target.removeAttribute("data-pressed");
};

/**
 * Render (or re-render) the tab buttons into the host from the current config —
 * the render target for nav-stack listeners and hashchange, so the active tab and
 * badges track the route.
 */
export function renderBar(): void {
  if (!bar.host || !bar.config) return;
  const div = bar.host.shadowRoot!.querySelector<HTMLElement>(".tabs");
  const tabs = bar.config.tabs || [];
  const active = activeIndex(tabs, here());

  render(
    html`${tabs.map((tab, i) => {
      const badge = tab.badge && badgeActive(tab.badge, nav.hassRef);
      return html`<button
        type="button"
        aria-current=${i === active ? "page" : nothing}
        class="group relative flex min-w-0 flex-1 flex-col items-center pb-[3px] pt-[5px]
               focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent
               focus-visible:[outline-offset:-2px]"
        @pointerdown=${(e: Event) => press(e, true)}
        @pointerup=${(e: Event) => press(e, false)}
        @pointercancel=${(e: Event) => press(e, false)}
        @pointerleave=${(e: Event) => press(e, false)}
        @click=${() => {
          if (norm(tab.path) === here()) return;
          navigate(tab.path);
        }}
      >
        <!-- content pill (the tabc span), capped to content width and centred;
             the active green wash now lives on the shared sliding .ind behind it,
             so this only carries text colour (crossfaded as the pill arrives) -->
        <span
          class="${type.caption} tabc pointer-events-none mx-auto flex w-full max-w-[96px] flex-col items-center
                 gap-[3px] whitespace-nowrap rounded-[9px] px-[2px] py-1 font-medium leading-[1.1]
                 transition-colors duration-200
                 group-data-[pressed=true]:bg-[rgba(255,255,255,0.06)]
                 ${i === active ? "text-accent" : "text-ink2"}"
        >
          <fib-icon
            class="h-[17px] w-[17px] [--mdc-icon-size:17px]"
            icon=${tab.icon || "solar:record-circle-bold-duotone"}
          ></fib-icon>
          <span>${tab.name || ""}</span>
        </span>
        ${
          badge
            ? html`<span
                class="absolute left-1/2 top-1 ml-[7px] h-[5px] w-[5px] rounded-full bg-accent"
              ></span>`
            : ""
        }
      </button>`;
    })}`,
    div!,
  );
  measureBar();
  syncIndicator(true); // glide the pill to the (possibly new) active tab
}

/**
 * Reflect HA's light/dark mode onto the bar host, so the nav bar follows the
 * theme like every card does. Called from the nav card's `set hass`.
 * @param hass — the Home Assistant object (carries `themes.darkMode`)
 */
export function reflectBarTheme(hass: unknown): void {
  if (bar.host) reflectTheme(bar.host, hass);
}

function buildBar(): HTMLElement {
  const host = document.createElement("div");
  host.id = "fibbers-nav";
  host.setAttribute("role", "navigation");
  host.setAttribute("aria-label", "Dashboard sections");
  const shadow = host.attachShadow({ mode: "open" });
  shadow.adoptedStyleSheets = [twSheet as CSSStyleSheet, hostSheet];
  const div = document.createElement("div");
  div.className = "bar";
  const ind = document.createElement("div");
  ind.className = "ind";
  const tabs = document.createElement("div");
  tabs.className = "tabs";
  div.append(ind, tabs); // pill first (behind), tab row second
  shadow.append(div);
  document.body.appendChild(host);
  reflectTheme(host, nav.hassRef); // paint the theme before HA's first hass push

  wireSwipe(div, tabs); // swipe-to-switch + click-swallow + arrows

  // Stored so detach() can disconnect it — an anonymous observer leaked one per
  // attach/detach cycle.
  if (window.ResizeObserver) {
    barRO = new ResizeObserver(() => {
      measureBar();
      if (!pill.dragging) syncIndicator(false); // keep the pill aligned on reflow
    });
    barRO.observe(div);
  }
  window.addEventListener("orientationchange", onOrientationChange);
  window.addEventListener("resize", measureBar);
  window.addEventListener("resize", onResizeInset);
  // Re-render on nav-stack changes and hash routing — bound with the host, torn
  // down in detach, so nothing fires against a removed bar.
  nav.listeners.add(renderBar);
  window.addEventListener("hashchange", renderBar);
  startNav();

  return host;
}

/**
 * Attach the singleton bar for one nav card (reference-counted — many card
 * instances, one bar). Builds the body-portal host on first attach, then applies
 * this card's config: offset, reserve, sidebar inset, auto-hide, tab-hiding, theme.
 * @param owner — the card instance keeping the bar alive
 * @param config — the nav card's config (tabs, offsets, theme, …)
 */
export function attach(owner: LitElement, config: NavConfig): void {
  bar.owners.add(owner);
  bar.config = config;
  registerTabs((config.tabs || []).map((t) => t.path));
  if (!bar.host || !document.body.contains(bar.host)) bar.host = buildBar();
  const offset = Number(config.offset_bottom) || 0;
  bar.host.style.bottom = offset ? `${offset}px` : "";
  renderBar();
  measureBar();
  syncViewReserve(); // apply on (re)config even if the height didn't change
  syncSidebarInset();
  setTimeout(scheduleInset, 200); // HA's shell may mount the sidebar a beat later
  if (config.auto_hide) enableAutoHide();
  setTabHiding(config.hide_ha_tabs as TabHideMode);
  applyTheme(config.theme);
  if (config.more_info) enableMoreInfo();
  else disableMoreInfo();
}

/**
 * Release one owner. On the last detach, tear the whole bar down — host, window
 * listeners, observers, and every injected side effect (tabs, theme, reserve) —
 * so a dashboard with no nav card is left untouched.
 * @param owner — the card instance releasing its hold on the bar
 */
export function detach(owner: LitElement): void {
  bar.owners.delete(owner);
  if (bar.owners.size === 0 && bar.host) {
    // Window listeners were added in buildBar; tear them down with the host so
    // nothing keeps firing against a removed bar.
    window.removeEventListener("orientationchange", onOrientationChange);
    window.removeEventListener("resize", measureBar);
    window.removeEventListener("resize", onResizeInset);
    window.removeEventListener("hashchange", renderBar);
    nav.listeners.delete(renderBar);
    stopNav();
    disableAutoHide();
    bar.host.remove();
    bar.host = null;
    bar.height = 0;
    // Reset the scroll bookkeeping and config too, so a re-attach doesn't inherit
    // a stale hidden/scroll state (the first hide-on-scroll would be swallowed).
    bar.hidden = false;
    bar.lastScroll = 0;
    bar.config = null;
    pill.dragging = false;
    pill.ready = false; // the next buildBar re-snaps the pill to the active tab
    stopInset();
    if (barRO) {
      barRO.disconnect();
      barRO = null;
    }
    removeTabHiding();
    removeTheme();
    removeViewReserve();
    disableMoreInfo();
  }
}
