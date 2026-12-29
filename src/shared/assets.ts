/* Where the files next to fibbers.js are. HA loads a HACS plugin with `import(url)`, so there is no
 * script element to take the address from. */

/** The icons, or `FIBBERS_ICONS_URL` for a copy somewhere else. */
export const iconsUrl = (): string =>
  (window as Window & { FIBBERS_ICONS_URL?: string }).FIBBERS_ICONS_URL ||
  "/hacsfiles/fibbers-home-assistant/icons.full.json";

/** Another file in the same folder. */
export const besideIcons = (name: string): string =>
  new URL(name, new URL(iconsUrl(), window.location.href)).href;
