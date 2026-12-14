import { describe, expect, test } from "bun:test";

import { parseAmount, typeKey } from "./keypad";

describe("keypad", () => {
  const type = (keys: string[]): string => keys.reduce(typeKey, "");

  test("builds an amount with at most two decimals", () => {
    expect(type(["1", "2", ",", "5", "0", "9"])).toBe("12,50");
    expect(parseAmount("12,50")).toBe(12.5);
  });
  test("a leading comma becomes 0, and a second comma is ignored", () => {
    expect(type([",", "5", ","])).toBe("0,5");
  });
  test("backspace removes the last key; a leading zero is replaced", () => {
    expect(type(["4", "back"])).toBe("");
    expect(type(["0", "7"])).toBe("7");
  });
  test("an empty amount is 0", () => {
    expect(parseAmount("")).toBe(0);
  });
});
