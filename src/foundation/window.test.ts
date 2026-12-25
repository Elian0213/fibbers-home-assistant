import { beforeAll, describe, expect, test } from "bun:test";

// The stylesheet asks for these when it loads; bun has no document.
beforeAll(() => {
  Object.assign(globalThis, {
    Document: function Document() {},
    CSSStyleSheet: function CSSStyleSheet() {},
  });
});

const load = () => import("./window");

const node = (localName: string, role: string | null = null): EventTarget =>
  ({ localName, getAttribute: () => role }) as unknown as EventTarget;

describe("whose Escape and focus it is", () => {
  const panel = node("div", "dialog");
  const host = node("fibbers-window");

  test("the window's own panel is a dialog, and still its own", async () => {
    const { otherDialog } = await load();
    expect(otherDialog([node("button"), panel, host, node("body")], host)).toBe(
      false,
    );
  });

  test("a page without a dialog has none", async () => {
    const { otherDialog } = await load();
    expect(otherDialog([node("button"), node("body")], host)).toBe(false);
  });

  test.each([
    "ha-dialog",
    "ha-adaptive-dialog",
    "ha-bottom-sheet",
    "ha-md-dialog",
    "md-dialog",
    "wa-dialog",
    "wa-drawer",
    "dialog",
  ])("%s of Home Assistant keeps them", async (name) => {
    const { otherDialog } = await load();
    expect(otherDialog([node("input"), node(name)], host)).toBe(true);
  });

  test("so does anything else with the role", async () => {
    const { otherDialog } = await load();
    expect(otherDialog([node("div", "dialog")], host)).toBe(true);
  });

  test("the document and the window have no role to ask for", async () => {
    const { otherDialog } = await load();
    expect(otherDialog([{} as EventTarget], host)).toBe(false);
  });
});
