/* The sidebar inset: on desktop the docked ha-sidebar overlaps the pinned bar,
 * so the bar's start edge is inset by the sidebar's measured width. 0 when the
 * drawer is modal (narrow), the sidebar is hidden, or respect_sidebar: false. */
import { deepFind } from "@shared/util";

import { nav } from "@core/nav-stack";
import { bar } from "@core/nav-state";

let sidebarRO: ResizeObserver | null = null;
let drawerMO: MutationObserver | null = null;
let insetScheduled = false;

// HA's shell elements, cached: deepFind walks every shadow tree in the document,
// and the inset is recomputed every frame while the sidebar animates. Re-found
// only once the cached node has left the DOM (an HA frontend reload).
const shellCache: Record<string, Element | null> = {};
function shellEl(tag: "ha-drawer" | "ha-sidebar"): Element | null {
  const hit = shellCache[tag];
  if (hit && hit.isConnected) return hit;
  shellCache[tag] = deepFind(tag);
  return shellCache[tag];
}

function computeInset(): number {
  if (!bar.config || bar.config.respect_sidebar === false) return 0;
  const drawer = shellEl("ha-drawer");
  if (drawer && drawer.getAttribute("type") === "modal") return 0; // narrow → overlay
  // HA's dockedSidebar is really a string ("docked" | "always_hidden" | "auto") —
  // custom-card-helpers just types it boolean.
  if (
    nav.hassRef &&
    (nav.hassRef as unknown as { dockedSidebar?: string }).dockedSidebar ===
      "always_hidden"
  )
    return 0;
  const sidebar = shellEl("ha-sidebar");
  const w = sidebar ? sidebar.getBoundingClientRect().width : 0;
  return w > 0 ? Math.round(w) : 0;
}

// Attach the observers once HA's shell exists; idempotent, safe to re-call.
function observeSidebar(): void {
  if (!sidebarRO && window.ResizeObserver) {
    const sidebar = shellEl("ha-sidebar");
    if (sidebar) {
      // scheduleInset ↔ syncSidebarInset ↔ observeSidebar form a cycle (rAF-broken).
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      sidebarRO = new ResizeObserver(scheduleInset); // expand/collapse + rail
      sidebarRO.observe(sidebar);
    }
  }
  if (!drawerMO && window.MutationObserver) {
    const drawer = shellEl("ha-drawer");
    if (drawer) {
      // eslint-disable-next-line @typescript-eslint/no-use-before-define -- same rAF-broken cycle
      drawerMO = new MutationObserver(scheduleInset); // narrow ↔ wide flip
      drawerMO.observe(drawer, { attributes: true, attributeFilter: ["type"] });
    }
  }
}

export function syncSidebarInset(): void {
  if (!bar.host) return;
  observeSidebar();
  const inset = computeInset();
  bar.host.style.insetInlineStart = inset ? `${inset}px` : ""; // RTL-correct; right:0 stays
  if (inset) bar.host.setAttribute("data-inset", "true");
  else bar.host.removeAttribute("data-inset");
}

// One write per frame — the sidebar animates and fires a lot.
export function scheduleInset(): void {
  if (insetScheduled) return;
  insetScheduled = true;
  requestAnimationFrame(() => {
    insetScheduled = false;
    syncSidebarInset();
  });
}

export function stopInset(): void {
  if (sidebarRO) {
    sidebarRO.disconnect();
    sidebarRO = null;
  }
  if (drawerMO) {
    drawerMO.disconnect();
    drawerMO = null;
  }
}
