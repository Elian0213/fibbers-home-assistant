/* Where the files next to fibbers.js are. HA loads a HACS plugin with `import(url)`, so there is no
 * script element to take the address from: it's the HACS path, or the folder of
 * `FIBBERS_ICONS_URL` for a copy somewhere else. */
const HACS = "/hacsfiles/fibbers-home-assistant/icons.full.json";

/** The address of a file that is released next to fibbers.js. */
export function assetUrl(name: string): string {
  const icons =
    (window as Window & { FIBBERS_ICONS_URL?: string }).FIBBERS_ICONS_URL ||
    HACS;
  return new URL(name, new URL(icons, window.location.href)).href;
}
