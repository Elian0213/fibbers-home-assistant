/* ================================================================== *
 * IN-EDITOR — is this card being shown by Home Assistant's dashboard editor?
 * HA sets `preview` on cards in the card picker and the edit dialog, and wraps
 * cards in edit-mode chrome on the dashboard itself. A card that opens a body
 * sheet, changes the URL or starts the nav singleton must not do that there.
 * ================================================================== */

const EDITOR_HOSTS = new Set([
  "hui-card-preview",
  "hui-card-options",
  "hui-card-edit-mode",
  "hui-dialog-edit-card",
  "hui-card-picker",
]);

/** True when `el` is a preview, or sits inside one of HA's editor elements. */
export function inEditor(el: Element & { preview?: boolean }): boolean {
  if (el.preview) return true;
  let node: Node | null = el;
  while (node) {
    if (node instanceof Element && EDITOR_HOSTS.has(node.localName))
      return true;
    node =
      node.parentNode instanceof ShadowRoot
        ? node.parentNode.host
        : node.parentNode;
  }
  return false;
}
