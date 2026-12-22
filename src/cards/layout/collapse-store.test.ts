/* Unit tests for fibbers-collapse's storage helpers. */
import { afterEach, describe, expect, test } from "bun:test";

import { collapseKey, hashText, loadOpen, saveOpen } from "./collapse-store";

const g = globalThis as { localStorage?: unknown };

afterEach(() => {
  delete g.localStorage;
});

describe("collapseKey", () => {
  test("uses the id when there is one", () => {
    expect(collapseKey({ id: "income", title: "Income" })).toBe(
      "fibbers:collapse:income",
    );
  });

  test("hashes the title otherwise, stable and distinct", () => {
    expect(collapseKey({ title: "Income" })).toBe(
      `fibbers:collapse:${hashText("Income")}`,
    );
    expect(hashText("Income")).toBe(hashText("Income"));
    expect(hashText("Income")).not.toBe(hashText("Accounts"));
  });
});

describe("loadOpen / saveOpen", () => {
  test("round-trip through localStorage", () => {
    const data = new Map<string, string>();
    g.localStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    };
    expect(loadOpen("k", false)).toBe(false);
    saveOpen("k", true);
    expect(loadOpen("k", false)).toBe(true);
    saveOpen("k", false);
    expect(loadOpen("k", true)).toBe(false);
  });

  test("fall back when storage throws or is missing", () => {
    expect(loadOpen("k", true)).toBe(true);
    expect(() => saveOpen("k", true)).not.toThrow();
    g.localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadOpen("k", true)).toBe(true);
  });
});
