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
