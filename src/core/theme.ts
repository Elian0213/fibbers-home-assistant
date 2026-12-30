/* The palette for the rest of Home Assistant, opt-in via `theme:` on fibbers-nav.
 *
 *   theme: none            (default) nothing
 *   theme: fibbers         this dashboard only: HA's theme vars in hui-root's shadow root, removed
 *                          when the last nav card detaches
 *   theme: fibbers-global  all of Home Assistant (sidebar, header, Settings, dialogs) via <html> */
import { THEME_VARS, clearGlobalVars, setGlobalVars } from "@core/global-css";
import { injectStyle, removeStyle } from "@core/hui-inject";

/** Every value the nav's `theme:` option accepts. */
export const THEMES = ["none", "fibbers", "fibbers-global"] as const;
export type ThemeMode = (typeof THEMES)[number];

const STYLE_ID = "fibbers-theme";

let mode: ThemeMode = "none";

// The sidebar and HA's dialogs render outside hui-root, so vars on its :host never reach them.
const unreachable = (k: string): boolean =>
  k.startsWith("--sidebar-") ||
  /dialog/.test(k) ||
  k === "--mdc-theme-surface" ||
  k === "--more-info-header-background";

// hui-root's host is closer than HA's own theme root, so these win without !important.
const scopedCss = (): string =>
  `:host {\n${Object.entries(THEME_VARS)
    .filter(([k]) => !unreachable(k))
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n")}\n}`;

/** Apply the theme when the bar attaches. */
export function applyTheme(next: ThemeMode = "none"): void {
  mode = next;
  if (mode === "fibbers-global") setGlobalVars();
  else clearGlobalVars();
  if (mode === "fibbers") injectStyle(STYLE_ID, scopedCss);
  else removeStyle(STYLE_ID);
}

/**
 * On the last nav detach. The global palette stays for the browser session: a Lovelace resource
 * can't run again on a page without a dashboard, so Settings would lose it.
 */
export function removeTheme(): void {
  removeStyle(STYLE_ID);
}
