/* The nav bar's shared state, and which of its tabs the route is on. */
import type { LitElement } from "lit";

import { norm } from "@shared/util";

import type { TabHideMode } from "@core/hide-tabs";
import { nav } from "@core/nav-stack";
import type { ThemeMode } from "@core/theme";

/** A badge dot config for a tab — lit when the entity is active (or equals `when`). */
export interface NavBadge {
  entity: string;
  when?: string;
}

/** A single tab in the bottom nav bar. */
interface NavTab {
  path: string;
  name?: string;
  icon?: string;
  match?: "prefix" | "exact";
  badge?: NavBadge;
}

/** The fibbers-nav card config the bar renders from. */
export interface NavConfig {
  tabs?: NavTab[];
  offset_bottom?: number;
  extra_bottom?: number;
  reserve?: number | null;
  respect_sidebar?: boolean;
  auto_hide?: boolean;
  hide_ha_tabs?: TabHideMode;
  theme?: ThemeMode | string;
  more_info?: boolean;
}

/** The one nav bar's shared, mutable runtime state. */
export interface Bar {
  host: HTMLElement | null;
  owners: Set<LitElement>;
  config: NavConfig | null;
  height: number;
  hidden: boolean;
  lastScroll: number;
}

/**
 * Shared mutable state for the one nav bar — the body-portal host, the set of
 * card owners keeping it alive, current config, and auto-hide scroll bookkeeping.
 */
export const bar: Bar = {
  host: null,
  owners: new Set<LitElement>(),
  config: null,
  height: 0,
  hidden: false,
  lastScroll: 0,
};

function tabMatches(tab: NavTab, path: string): boolean {
  const target = norm(tab.path);
  if (tab.match === "prefix")
    return path === target || path.startsWith(`${target}/`);
  return path === target;
}

export function activeIndex(tabs: NavTab[], path: string): number {
  const exact = tabs.findIndex((t) => norm(t.path) === path);
  if (exact !== -1) return exact;
  const pre = tabs.findIndex((t) => tabMatches(t, path));
  if (pre !== -1) return pre;
  const root = nav.stack.length ? norm(nav.stack[0]) : null;
  return root ? tabs.findIndex((t) => norm(t.path) === root) : -1;
}
