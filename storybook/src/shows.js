/* Story tests: wait until a card shows the given text. Cards render in their
 * shadow roots, so the text is read through every shadow root on the way. */
import { expect, waitFor } from "storybook/test";

/** The visible text under `node`, shadow roots included. */
export function deepText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.hidden) return "";
  const kids = [
    ...(node.shadowRoot ? [node.shadowRoot] : []),
    ...node.childNodes,
  ];
  return kids.map(deepText).join(" ");
}

/** A play function: passes once every text appears in the story. */
export const shows =
  (...texts) =>
  async ({ canvasElement }) => {
    await waitFor(() => {
      const text = deepText(canvasElement).replace(/\s+/g, " ");
      texts.forEach((t) => expect(text).toContain(t));
    });
  };

// Every element under `node` matching `selector`, shadow roots included, without the levels of a
// window that another one is on top of.
export function deepAll(node, selector) {
  const here = node.querySelectorAll
    ? [...node.querySelectorAll(selector)].filter((n) => !n.closest("[hidden]"))
    : [];
  const kids = [
    ...(node.shadowRoot ? [node.shadowRoot] : []),
    ...(node.querySelectorAll ? node.querySelectorAll("*") : []),
  ].filter(
    (n) =>
      n instanceof ShadowRoot || (n.shadowRoot && !n.closest("[hidden]")),
  );
  return [
    ...here,
    ...kids.flatMap((k) => deepAll(k.shadowRoot ?? k, selector)),
  ];
}

/** Click the button or label in the story whose text contains `text`. */
export async function press(canvasElement, text) {
  let target;
  await waitFor(() => {
    target = deepAll(canvasElement, "button, label").find(
      (el) => deepText(el).includes(text) && !el.disabled,
    );
    expect(target).toBeTruthy();
  });
  target.click();
}

// Whether an element clips or scrolls its content, so what is inside may
// reach past it on purpose.
const clips = (el) =>
  ["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(el).overflowX);

/**
 * A play function: passes once the story shows every text and nothing in it
 * reaches past the story's column, the element the story rendered.
 */
export const fits =
  (...texts) =>
  async (ctx) => {
    await shows(...texts)(ctx);
    const column = ctx.canvasElement.firstElementChild;
    const edge = column.getBoundingClientRect().right + 1;
    const outside = [];
    const walk = (node) => {
      [...(node.shadowRoot?.children ?? []), ...node.children].forEach((el) => {
        if (el.getBoundingClientRect().right > edge)
          outside.push(`${el.tagName.toLowerCase()}.${el.className}`);
        if (!clips(el)) walk(el);
      });
    };
    walk(column);
    expect(outside).toEqual([]);
  };

/**
 * Close the finance window a story opened; the next story starts without.
 * Done once the browser went back from it, which closes any open window.
 */
export async function closeDialog() {
  if (!document.querySelector("fibbers-window[open]")) return;
  const wentBack = new Promise((done) => {
    window.addEventListener("popstate", done, { once: true });
  });
  document.querySelector("fibbers-window").close();
  await wentBack;
}

/** The arrow in the title of a window. */
export const arrowBack = () =>
  deepAll(document.body, "[role=dialog] .back")[0].click();

/** The shadow root of the menu bar, which hangs in the body. */
export const menu = () =>
  document.querySelector("#fibbers-nav")?.shadowRoot ??
  document.createDocumentFragment();
