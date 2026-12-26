/* The nav bar's shared state, and which of its tabs the route is on. */
import type { LitElement } from "lit";

import { norm } from "@shared/util";

import type { TabHideMode } from "@core/hide-tabs";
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
  /** Paths of pages without a tab of their own that belong to this one. */
  pages?: string[];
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

const isUnder = (tab: NavTab, path: string): boolean =>
  tab.match === "prefix" && path.startsWith(`${norm(tab.path)}/`);

/** The tab of `path`: its own, else the one it belongs to, else -1. */
export function activeIndex(tabs: NavTab[], path: string): number {
  const own = tabs.findIndex((t) => norm(t.path) === path);
  if (own !== -1) return own;
  const parent = tabs.findIndex((t) => t.pages?.some((p) => norm(p) === path));
  return parent !== -1 ? parent : tabs.findIndex((t) => isUnder(t, path));
}
