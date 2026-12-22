import { describe, expect, test } from "bun:test";

import { amountText, parseMoney } from "./money-field";

describe("parseMoney", () => {
  test.each([
    ["en", "180", 180],
    ["en", "€1,234.50", 1234.5],
    ["en", "1,234", 1234],
    ["en", "12,50", 12.5],
    ["nl", "€ 1.234,50", 1234.5],
    ["nl", "1.234", 1234],
    ["nl", "12.5", 12.5],
    ["nl", ",50", 0.5],
    ["en", "12.", 12],
  ])("%s: %s", (lang, text, amount) => {
    expect(parseMoney(lang, text)).toBe(amount);
  });

  test("anything else is no amount", () => {
    ["", "€", "abc", "-5", "1e3"].forEach((text) =>
      expect(parseMoney("en", text)).toBeNull(),
    );
  });

  test("reads back what it writes", () => {
    ["en", "nl"].forEach((lang) =>
      [0, 180, 1200, 1234.56].forEach((n) =>
        expect(parseMoney(lang, amountText(lang, n))).toBe(n),
      ),
    );
  });
});
