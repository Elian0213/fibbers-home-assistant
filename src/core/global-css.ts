/* ================================================================== *
 * GLOBAL CSS — the opt-in "restyle all of Home Assistant" route
 * (`theme: fibbers-global` on the nav, or `window.FIBBERS.injectGlobalCss()`).
 * Sets HA's theme vars on <html> with !important; they inherit into shadow DOM,
 * so more-info dialogs match too. Mirrors themes/fibbers.yaml. Not called on
 * load. `DARK_VARS` is also used by src/core/theme.ts for the per-dashboard
 * `theme:` option. `window.FIBBERS_DISABLE_GLOBAL_CSS = true` turns it off.
 * ================================================================== */
import { T } from "@shared/tokens";

/** A map of HA theme-var names to their CSS values. */
export type ThemeVars = Record<string, string>;

const STYLE_ID = "fibbers-global";

/**
 * The dark forest-green palette as HA theme-var declarations. Shared surface —
 * global-css sets these on <html>; theme.ts reuses the same object scoped to one
 * dashboard's hui-root.
 */
export const DARK_VARS: ThemeVars = {
  // grounds & surfaces
  "--primary-background-color": T.bg,
  "--secondary-background-color": T.nav,
  "--card-background-color": T.card,
  "--ha-card-background": T.card,
  "--app-header-background-color": T.bg,
  "--app-header-text-color": T.ink,
  "--sidebar-background-color": "#0E1315",
  "--sidebar-icon-color": T.muted,
  "--sidebar-text-color": T.ink2,
  "--sidebar-selected-icon-color": T.accent,
  "--sidebar-selected-text-color": T.ink,
  "--divider-color": T.line,
  // text
  "--primary-text-color": T.ink,
  "--secondary-text-color": "#8B999C",
  "--disabled-text-color": "#5C6A6D",
  "--text-primary-color": T.bg,
  // accent (green); amber is reserved for --warning-color
  "--primary-color": T.accent,
  "--accent-color": T.accent,
  "--state-icon-color": "#8B999C",
  "--state-icon-active-color": T.accent,
  "--error-color": T.red,
  "--warning-color": T.amber,
  "--success-color": T.green,
  "--info-color": T.blue,
  // cards
  "--ha-card-border-radius": "15px",
  "--ha-card-border-width": "1px",
  "--ha-card-border-color": T.line,
  "--ha-card-box-shadow": "none",
  // dialogs (the more-info sheet you get tapping a light)
  "--ha-dialog-border-radius": "22px",
  "--mdc-dialog-scrim-color": "rgba(6,9,10,.72)",
  "--mdc-theme-surface": T.sheet,
  "--ha-dialog-surface-background": T.sheet,
  "--more-info-header-background": T.sheet,
  "--dialog-backdrop-filter": "blur(3px)",
  // controls
  "--switch-checked-color": T.accent,
  "--switch-checked-button-color": T.ink,
  "--switch-checked-track-color": "#2E5238",
  "--switch-unchecked-button-color": "#8B999C",
  "--switch-unchecked-track-color": T.line,
  "--paper-slider-active-color": T.accent,
  "--paper-slider-knob-color": T.accent,
  "--paper-slider-container-color": "#2C3639",
};

/**
 * Set a palette on <html> with !important so it inherits into every shadow root —
 * HA's sidebar, header, Settings, and the more-info dialogs all pick it up. Replaces
 * any previous global palette (so switching dark↔light is clean). Skipped when
 * `FIBBERS_DISABLE_GLOBAL_CSS` is set.
 * @param vars — HA theme-var map (defaults to the dark palette)
 */
export function setGlobalVars(vars: ThemeVars = DARK_VARS): void {
  if (
    (window as unknown as { FIBBERS_DISABLE_GLOBAL_CSS?: boolean })
      .FIBBERS_DISABLE_GLOBAL_CSS
  )
    return;
  const decls = Object.entries(vars)
    .map(([k, v]) => `  ${k}: ${v} !important;`)
    .join("\n");
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = `html {\n${decls}\n}`;
}

/** Remove the global palette, restoring HA's own theme everywhere. */
export function clearGlobalVars(): void {
  const style = document.getElementById(STYLE_ID);
  if (style) style.remove();
}

/** The dark palette on <html>; exposed as `window.FIBBERS.injectGlobalCss()`. */
export function injectGlobalCss(): void {
  setGlobalVars(DARK_VARS);
}
