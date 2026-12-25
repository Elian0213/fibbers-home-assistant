/* The sheets with an address: the page goes to `#hall`, and the window (foundation/window.ts) opens
 * with the cards of the fibbers-sheet with that id. */
import {
  closeWindow,
  openWindow,
  updateWindow,
  windowMoved,
} from "@/foundation/window";
import { cardsContent } from "@/foundation/window-cards";
import { ChildCards } from "@shared/child-cards";
import { sheetStep } from "@shared/window-steps";
import type { HomeAssistant } from "@/types/home-assistant";

/** What the window needs of a fibbers-sheet. */
export interface SheetCard extends Element {
  _config?: { title?: string; subtitle?: string; cards?: unknown[] };
  _hass?: HomeAssistant;
  /** Its cards, built when it first opens and kept for the next time. */
  _children?: ChildCards;
}

const sheets = new Map<string, SheetCard>();
let open: SheetCard | null = null;

function cardsOf(sheet: SheetCard): ChildCards {
  const card = sheet;
  if (!card._children) {
    const children = new ChildCards();
    children.build(card._config?.cards ?? []).catch(() => {
      card._children = undefined; // try again next time
    });
    card._children = children;
  }
  card._children.hass = card._hass;
  return card._children;
}

function openSheet(sheet: SheetCard, came: boolean): void {
  sheetStep(came);
  const children = cardsOf(sheet);
  open = sheet;
  openWindow({
    heading: sheet._config?.title ?? "",
    line: sheet._config?.subtitle,
    hass: sheet._hass,
    source: sheet,
    content: cardsContent(children, sheet._hass),
    update: (hass) => {
      children.hass = hass;
    },
  });
}

const atAddress = (): string => window.location.hash.slice(1);

function onHash(e: HashChangeEvent): void {
  if (!windowMoved(e)) return;
  open = null;
  const sheet = sheets.get(atAddress());
  if (sheet) openSheet(sheet, true);
}

/** Open the window for `#id` from now on; right away when the page is there already. */
export function registerSheet(id: string, sheet: SheetCard): void {
  if (!sheets.size) window.addEventListener("hashchange", onHash);
  sheets.set(id, sheet);
  if (atAddress() === id) openSheet(sheet, false);
}

/** The card is gone or has another id. Only its own entry: a new card may have taken it over. */
export function unregisterSheet(id: string, sheet: SheetCard): void {
  if (sheets.get(id) !== sheet) return;
  sheets.delete(id);
  if (!sheets.size) window.removeEventListener("hashchange", onHash);
  if (open === sheet && atAddress() === id) closeWindow();
}

/** Pass on the states while the window of this sheet is open. */
export function updateSheet(sheet: SheetCard, hass: HomeAssistant): void {
  if (open === sheet) updateWindow(hass);
}
