import { expect, test } from "bun:test";

import { moneyText } from "./money";

const hl = { locale: { language: "en" } };

test("the sign says what the money did, whatever sign it came with", () => {
  for (const amount of [31.2, -31.2]) {
    expect(moneyText(hl, amount, "in", true)).toBe("+€31.20");
    expect(moneyText(hl, amount, "out", true)).toBe("−€31.20");
    expect(moneyText(hl, amount, "moved", true)).toBe("€31.20");
    expect(moneyText(hl, amount, "saved")).toBe("€31");
  }
});

test("nothing has no sign", () => {
  expect(moneyText(hl, 0, "in", true)).toBe("€0.00");
  expect(moneyText(hl, -0.2, "out")).toBe("€0");
});
