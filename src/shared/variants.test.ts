/* Unit tests for joining class strings. */
import { describe, expect, test } from "bun:test";

import { cx } from "./variants";

describe("cx", () => {
  test("joins class strings with a space", () => {
    expect(cx("a", "b", "c")).toBe("a b c");
  });

  test("drops falsy entries", () => {
    expect(cx("a", false, null, undefined, "", 0, "b")).toBe("a b");
  });

  test("no arguments yields the empty string", () => {
    expect(cx()).toBe("");
  });
});
