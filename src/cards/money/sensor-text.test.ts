/* Unit tests for the household sensor message text. */
import { describe, expect, test } from "bun:test";

import { formatParams, messages, sensorText } from "./sensor-text";

const en = { language: "en" } as never;
const nl = { language: "nl" } as never;

describe("sensor text", () => {
  test("money and dates are formatted, days drive the plural", () => {
    const p = formatParams(nl, { per_day: 40, date: "2026-12-25", days: 1 });
    expect(String(p.per_day).replace(/\s/, " ")).toBe("€ 40");
    expect(p.date).toBe("25 dec");
    expect(p.count).toBe(1);
  });

  test("translates a known key and falls back to the key itself", () => {
    expect(
      sensorText(nl, "money.day_budget.note", "income_expected", {
        person: "Person A",
      }),
    ).toContain("Person A");
    expect(sensorText(en, "money.day_budget.note", "brand_new")).toBe(
      "brand_new",
    );
  });

  test("messages keeps only {key} objects", () => {
    expect(messages([{ key: "a" }, null, { nokey: 1 }, "x"])).toEqual([
      { key: "a" },
    ]);
    expect(messages(undefined)).toEqual([]);
  });
});
