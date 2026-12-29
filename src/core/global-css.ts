/* The opt-in "restyle all of Home Assistant" route (`theme: fibbers-global` on the nav).
 * Sets HA's theme vars on <html> with !important; they inherit into shadow DOM, so
 * more-info dialogs match too. Mirrors themes/fibbers.yaml. `THEME_VARS` is also used by
 * src/core/theme.ts for the per-dashboard `theme:` option.
 * `window.FIBBERS_DISABLE_GLOBAL_CSS = true` turns it off. */
import { T } from "../generated/tokens.gen.js";

/** A map of HA theme-var names to their CSS values. */
export type ThemeVars = Record<string, string>;

const STYLE_ID = "fibbers-global";

/**
 * The palette as HA theme-var declarations. Shared surface —
 * global-css sets these on <html>; theme.ts reuses the same object scoped to one
 * dashboard's hui-root.
 */
export const THEME_VARS: ThemeVars = {
  // grounds & surfaces
  "--primary-background-color": T.bg,
  "--secondary-background-color": T.card,
  "--card-background-color": T.card,
  "--ha-card-background": T.card,
  "--app-header-background-color": T.bg,
  "--app-header-text-color": T.ink,
  "--sidebar-background-color": T.card,
  "--sidebar-icon-color": T.muted,
  "--sidebar-text-color": T.muted,
  "--sidebar-selected-icon-color": T.mint,
  "--sidebar-selected-text-color": T.ink,
  "--divider-color": T.line,
  "--ha-font-family-body": "Geist, system-ui, sans-serif",
  // text
  "--primary-text-color": T.ink,
  "--secondary-text-color": T.muted,
  "--disabled-text-color": T.bar2,
  "--text-primary-color": T.bg,
  // on, and what needs you
  "--primary-color": T.mint,
  "--accent-color": T.mint,
  "--state-icon-color": T.muted,
  "--state-icon-active-color": T.mint,
  "--error-color": T.orange,
  "--warning-color": T.orange,
  "--success-color": T.mint,
  "--info-color": T.ink,
  // cards
  "--ha-card-border-radius": "3px",
  "--ha-card-border-width": "0",
  "--ha-card-border-color": T.line,
  "--ha-card-box-shadow": "none",
  // dialogs (the more-info sheet you get tapping a light)
  "--ha-dialog-border-radius": "3px",
  "--mdc-dialog-scrim-color": `${T.bg}cc`,
  "--mdc-theme-surface": T.card,
  "--ha-dialog-surface-background": T.card,
  "--more-info-header-background": T.card,
  "--dialog-backdrop-filter": "none",
  // controls
  "--switch-checked-color": T.mint,
  "--switch-checked-button-color": T.ink,
  "--switch-checked-track-color": T.track,
  "--switch-unchecked-button-color": T.muted,
  "--switch-unchecked-track-color": T.line,
  "--paper-slider-active-color": T.mint,
  "--paper-slider-knob-color": T.mint,
  "--paper-slider-container-color": T.track,
};

/**
 * Set a palette on <html> with !important so it inherits into every shadow root —
 * HA's sidebar, header, Settings, and the more-info dialogs all pick it up. Replaces
 * the last one. Skipped when `FIBBERS_DISABLE_GLOBAL_CSS` is set.
 */
export function setGlobalVars(): void {
  if (
    (window as unknown as { FIBBERS_DISABLE_GLOBAL_CSS?: boolean })
      .FIBBERS_DISABLE_GLOBAL_CSS
  )
    return;
  const decls = Object.entries(THEME_VARS)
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
