/* ================================================================== *
 * measure — how wide a text is in the font of an element, to choose a form
 * that fits before it is drawn.
 * ================================================================== */
const canvas = document.createElement("canvas").getContext("2d");

/** The width in pixels of `text`, `size` pixels high, in the font of `like`. */
export function textWidth(
  like: Element,
  text: string,
  size: number,
  weight = 700,
): number {
  if (!canvas) return 0;
  canvas.font = `${weight} ${size}px ${getComputedStyle(like).fontFamily}`;
  return canvas.measureText(text).width;
}
