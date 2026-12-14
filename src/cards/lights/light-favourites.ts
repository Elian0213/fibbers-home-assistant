/* ================================================================== *
 * light-favourites — the saved lamp colours shared by every light-detail card.
 *
 * A favourite is a white ({ k }) or a colour ({ h, s }). The list lives in an
 * input_text when one is configured (or the conventional
 * `input_text.fibbers_light_favourites` exists), so every device sees the same
 * list; otherwise in this browser's localStorage. The stored form is compact JSON
 * — `[[2700],[30,90]]`, one number for kelvin, two for hue/sat — so a 255-char
 * input_text holds the whole capped list.
 * ================================================================== */
import { GROUP_K, sameColour } from "./light-detail-math";

export type Favourite = { k: number } | { h: number; s: number };

export const MAX_FAVOURITES = 12;
export const DEFAULT_ENTITY = "input_text.fibbers_light_favourites";
const STORAGE_KEY = "fibbers:light-favourites";

export const DEFAULT_FAVOURITES: Favourite[] = [
  { k: 2700 },
  { k: 4000 },
  { k: 6500 },
  { h: 0, s: 90 },
  { h: 30, s: 90 },
  { h: 200, s: 90 },
  { h: 280, s: 80 },
];

const finite = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n);

function fromTuple(v: unknown): Favourite | null {
  if (!Array.isArray(v)) return null;
  if (v.length === 1 && finite(v[0])) return { k: Math.round(v[0]) };
  if (v.length === 2 && finite(v[0]) && finite(v[1]))
    return { h: Math.round(v[0]), s: Math.round(v[1]) };
  return null;
}

/** Parse the stored form; null when it isn't a list of favourites. */
export function parseFavourites(raw: unknown): Favourite[] | null {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch (_) {
      return null;
    }
  }
  if (!Array.isArray(v)) return null;
  const list = v.map(fromTuple).filter((f): f is Favourite => !!f);
  return list.length ? list.slice(0, MAX_FAVOURITES) : null;
}

/** The compact stored form. */
export const serializeFavourites = (list: Favourite[]): string =>
  JSON.stringify(list.map((f) => ("k" in f ? [f.k] : [f.h, f.s])));

/** True when two favourites read as the same light. */
export function sameFavourite(a: Favourite, b: Favourite): boolean {
  if ("k" in a && "k" in b) return Math.abs(a.k - b.k) <= GROUP_K;
  if ("h" in a && "h" in b) return sameColour([a.h, a.s], [b.h, b.s]);
  return false;
}

/** Append `f` unless an equal one exists; the oldest entry drops past the cap. */
export function addFavourite(list: Favourite[], f: Favourite): Favourite[] {
  if (list.some((x) => sameFavourite(x, f))) return list;
  return [...list, f].slice(-MAX_FAVOURITES);
}

/** Drop the favourite at `index`. */
export const removeFavourite = (
  list: Favourite[],
  index: number,
): Favourite[] => list.filter((_, i) => i !== index);

/** The list from localStorage, or null when none was saved. */
export function loadLocal(): Favourite[] | null {
  try {
    return parseFavourites(localStorage.getItem(STORAGE_KEY));
  } catch (_) {
    return null;
  }
}

/** Save the list to localStorage (best effort; private mode just forgets). */
export function saveLocal(list: Favourite[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeFavourites(list));
  } catch (_) {
    /* private mode */
  }
}
