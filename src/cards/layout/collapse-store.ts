/* ================================================================== *
 * collapse-store — where fibbers-collapse remembers whether it is open: one
 * localStorage key per card, from its `id` or else a short hash of its title,
 * so the state survives a reload on this device. Storage errors (private
 * mode, blocked storage) fall back to the configured default.
 * ================================================================== */

const PREFIX = "fibbers:collapse:";

/** A short, stable base-36 hash of `text` (djb2). */
export function hashText(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1)
    h = (h * 33 + text.charCodeAt(i)) % 4294967296;
  return h.toString(36);
}

/** The storage key of one collapse card. */
export const collapseKey = (c: { id?: string; title?: string }): string =>
  PREFIX + (c.id ? c.id : hashText(c.title || ""));

/** The remembered open state, or `fallback` when none was saved or storage fails. */
export function loadOpen(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : raw === "1";
  } catch (_) {
    return fallback;
  }
}

/** Remember the open state (best effort; private mode just forgets). */
export function saveOpen(key: string, open: boolean): void {
  try {
    localStorage.setItem(key, open ? "1" : "0");
  } catch (_) {
    /* private mode */
  }
}
