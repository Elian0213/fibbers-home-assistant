/* Unit tests for the money-health view model. */
import { describe, expect, test } from "bun:test";

import { readHealth } from "./money-health-model";

describe("readHealth", () => {
  test("reads the verdict, signals and advice", () => {
    const m = readHealth("almost", {
      signals: [
        { level: "ok", key: "savings_on_track", params: {} },
        { level: "warn", key: "last_week_over", params: { amount: 40 } },
        { level: "loud", key: "brand_new" },
        { level: "bad" },
      ],
      advice: [{ key: "max_per_day", params: { amount: 40 } }, 3],
    });
    expect(m.verdict).toBe("almost");
    expect(m.signals.map((s) => [s.level, s.key])).toEqual([
      ["ok", "savings_on_track"],
      ["warn", "last_week_over"],
      ["warn", "brand_new"],
    ]);
    expect(m.advice).toEqual([{ key: "max_per_day", params: { amount: 40 } }]);
  });

  test("an unknown state has no verdict; missing lists are empty", () => {
    const m = readHealth("excellent", {});
    expect(m.verdict).toBeNull();
    expect(m.signals).toEqual([]);
    expect(m.advice).toEqual([]);
  });
});
