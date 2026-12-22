import { describe, expect, test } from "bun:test";

import { DIALOG_KINDS, dialogCard, page, PAGE_SIZE } from "./dialog";

describe("dialog", () => {
  test("every kind has its own body element, params as its config", () => {
    expect(dialogCard("payments", { month: "2031-02" })).toEqual({
      type: "custom:fibbers-finance-payments",
      month: "2031-02",
    });
    expect(new Set(DIALOG_KINDS.map((k) => dialogCard(k).type)).size).toBe(
      DIALOG_KINDS.length,
    );
  });

  test("params can't change the body's type", () => {
    expect(dialogCard("why", { type: "custom:other" }).type).toBe(
      "custom:fibbers-finance-why",
    );
  });

  test("lists show 25 rows, each Load more adds 25", () => {
    const rows = Array.from({ length: 60 }, (_, i) => i);
    expect(page(rows, 0).shown).toHaveLength(PAGE_SIZE);
    expect(page(rows, 0).more).toBe(true);
    expect(page(rows, 1).shown).toHaveLength(50);
    expect(page(rows, 2)).toEqual({ shown: rows, more: false });
    expect(page([], 0)).toEqual({ shown: [], more: false });
  });
});
