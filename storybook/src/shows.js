/* Story tests: wait until a card shows the given text. Cards render in their
 * shadow roots, so the text is read through every shadow root on the way. */
import { expect, waitFor } from "storybook/test";

/** The visible text under `node`, shadow roots included. */
export function deepText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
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

// Every element under `node` matching `selector`, shadow roots included.
function deepAll(node, selector) {
  const here = node.querySelectorAll
    ? [...node.querySelectorAll(selector)]
    : [];
  const kids = [
    ...(node.shadowRoot ? [node.shadowRoot] : []),
    ...(node.querySelectorAll ? node.querySelectorAll("*") : []),
  ].filter((n) => n.shadowRoot || n instanceof ShadowRoot);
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
