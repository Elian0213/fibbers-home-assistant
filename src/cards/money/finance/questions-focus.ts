/* ================================================================== *
 * questions-focus — from a card that says something waits for an answer to
 * the questions themselves: go where its `tap_action` leads, then bring
 * the Quick questions card into view with the focus on its heading.
 * ================================================================== */
import { runAction, type ActionConfig } from "@shared/actions";
import { deepFind } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

// How often to look for the card, and for how long.
const LOOK_MS = 100;
const GIVE_UP_MS = 5000;

const pause = (): Promise<void> =>
  new Promise((done) => {
    setTimeout(done, LOOK_MS);
  });

/**
 * The questions card once its questions are in; after the time limit as it
 * is, or null when the page has none.
 */
async function questionsCard(): Promise<Element | null> {
  const end = Date.now() + GIVE_UP_MS;
  for (;;) {
    const card = deepFind("fibbers-questions");
    const root = card?.shadowRoot;
    const heading = root?.querySelector("h2");
    if (heading && !root?.querySelector("[aria-busy=true]")) return card;
    if (Date.now() > end) return heading ? card : null;
    // eslint-disable-next-line no-await-in-loop -- one look after the other
    await pause();
  }
}

async function focusQuestions(): Promise<void> {
  const card = await questionsCard();
  const heading = card?.shadowRoot?.querySelector("h2");
  if (!(card instanceof HTMLElement) || !heading) return;
  // Clear of Home Assistant's header.
  card.style.scrollMarginTop = "calc(var(--header-height, 56px) + 16px)";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  card.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  heading.focus({ preventScroll: true });
}

/** Run `action`; when it goes to a page, go on to the questions there. */
export function openQuestions(
  action: ActionConfig,
  host: Element & { hass?: HomeAssistant },
): void {
  runAction(action, host.hass, host);
  if (action.action === "navigate") focusQuestions();
}
