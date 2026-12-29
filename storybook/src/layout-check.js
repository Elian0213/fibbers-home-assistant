/* What a page must keep to in any language and width: room between the parts of
 * a card, nothing sticking out, controls big enough to tap and text big enough
 * to read. */
import { expect, waitFor } from "storybook/test";

import { deepAll, menu } from "./shows.js";

const GAP = 8;
// Between the cards of a page, and under its title.
const BETWEEN = 16;
const TARGET = 44;
const TEXT = 12;
// Seven days fit a phone only when each is a pixel narrower.
const DAY_COLUMN = 43;

const visible = (el) => {
  const style = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    box.width > 1 &&
    box.height > 1
  );
};

const inside = (root) =>
  [...root.querySelectorAll("*")].filter(
    (el) => !el.closest(".sr-only, svg") && visible(el),
  );

const name = (el) =>
  `<${el.tagName.toLowerCase()}> "${(el.ariaLabel || el.textContent || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)}"`;

/** Parts of a card less than 8 px apart, top to bottom; not those beside each other. */
function tooClose(surface, list) {
  // The rows of a list have their room inside, and a line between them.
  if (list && surface.matches("ul")) return [];
  const parts = [...surface.children].filter(visible);
  return parts.slice(1).flatMap((el, i) => {
    const above = parts[i].getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (box.left >= above.right || above.left >= box.right) return [];
    const gap = Math.round(box.top - above.bottom);
    return gap < GAP ? [`${gap} px above ${name(el)}`] : [];
  });
}

/** Whatever reaches past its card; a scrolling part may be wider inside. */
function sticksOut(card, elements) {
  const edge = card.getBoundingClientRect();
  return elements
    .filter((el) => !el.closest(".overflow-x-auto, .truncate"))
    .filter((el) => {
      const box = el.getBoundingClientRect();
      return box.right > edge.right + 1 || box.left < edge.left - 1;
    })
    .map((el) => `outside its card: ${name(el)}`);
}

/** Buttons and fields smaller than 44 px; a hidden radio counts as its label. */
function tooSmall(elements) {
  return elements
    .filter((el) =>
      el.matches(
        "button, input:not([type=radio]), select, label:has(input[type=radio])",
      ),
    )
    .filter((el) => !el.matches("input[type=checkbox]"))
    .flatMap((el) => {
      const { width, height } = el.getBoundingClientRect();
      const min = el.closest(".grid-cols-7") ? DAY_COLUMN : TARGET;
      return Math.round(height) < TARGET || Math.round(width) < min
        ? [`${Math.round(width)} × ${Math.round(height)} px: ${name(el)}`]
        : [];
    });
}

const tooTiny = (elements) =>
  elements
    .filter((el) =>
      [...el.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
      ),
    )
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < TEXT)
    .map((el) => `${getComputedStyle(el).fontSize} text: ${name(el)}`);

/** A card's faults, each with the card's name. */
function faults(card) {
  const root = card.shadowRoot;
  const elements = inside(root);
  const surface = root.querySelector(".bg-card");
  return [
    ...(surface ? tooClose(surface, card.localName === "fibbers-list") : []),
    ...sticksOut(card, elements),
    ...tooSmall(elements),
    ...tooTiny(elements),
  ].map((fault) => `${card.localName}: ${fault}`);
}

/** The distance from a card to the one below it, across sections. */
function unevenly(cards) {
  const boxes = cards.map((card) => [card, card.getBoundingClientRect()]);
  return boxes.flatMap(([card, box]) => {
    const below = boxes
      .filter(
        ([, b]) =>
          b.top >= box.bottom && b.left < box.right && b.right > box.left,
      )
      .map(([, b]) => b.top - box.bottom);
    const gap = Math.round(Math.min(...below));
    // Sections beside each other end where the longest does.
    const inSection =
      card.nextElementSibling || card.localName.endsWith("title");
    return inSection && gap !== BETWEEN
      ? [`${gap} px under ${card.localName}`]
      : [];
  });
}

/** A play function: passes when no card on the page has a fault. */
export async function tidy({ canvasElement }) {
  // The sections for the other kind of screen don't show.
  const cards = deepAll(canvasElement, ".section > *").filter(
    (card) => card.getClientRects().length,
  );
  await waitFor(() => {
    cards.forEach((card) =>
      expect(card.shadowRoot.querySelector("[aria-busy=true]")).toBeNull(),
    );
  });
  const page = document.documentElement;
  await waitFor(() => expect(unevenly(cards)).toEqual([]));
  expect({
    faults: cards.flatMap(faults),
    scrollsSideways: page.scrollWidth > page.clientWidth,
  }).toEqual({ faults: [], scrollsSideways: false });
}

/** A play function: at the end of the page the menu is clear of the cards. */
export async function clearsMenu({ canvasElement }) {
  await waitFor(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const cards = deepAll(canvasElement, ".section > *").filter(visible);
    const end = Math.max(...cards.map((c) => c.getBoundingClientRect().bottom));
    const bar = menu().querySelector(".bar");
    expect(bar.getBoundingClientRect().top - end).toBeGreaterThanOrEqual(16);
  });
}
