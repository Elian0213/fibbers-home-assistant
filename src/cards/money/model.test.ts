import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import { readFinance } from "./model";

function hassWith(states: Record<string, [string, object?]>): HomeAssistant {
  const out: Record<string, unknown> = {};
  Object.entries(states).forEach(([id, [state, attributes]]) => {
    out[id] = { entity_id: id, state, attributes: attributes || {} };
  });
  return {
    states: out,
    locale: { language: "nl" },
  } as unknown as HomeAssistant;
}

const NOW = new Date(2026, 2, 10, 12); // day 14 of a 28-day period (25 Feb – 25 Mar)

const hass = hassWith({
  "input_select.financieel_plan": [
    "Realistisch",
    { options: ["Zoals nu", "Realistisch", "Minimaal"] },
  ],
  "input_datetime.salarisdag": ["2026-01-25", { has_date: true, day: 25 }],
  "input_number.budget_boodschappen_realistisch": ["400"],
  "input_number.budget_boodschappen_zoals_nu": ["600"],
  "input_number.budget_uitjes_realistisch": ["160"],
  "sensor.uitgaven_boodschappen_periode": [
    "240",
    {
      transactions: [
        { date: "2026-03-10", amount: 20, shop: "Supermarkt A" },
        { date: "2026-03-09", amount: 40, shop: "Supermarkt B" },
        { date: "2026-03-01", amount: 180, shop: "Supermarkt A" },
      ],
    },
  ],
  "sensor.uitgaven_uitjes_periode": ["40"],
});

const cfg = {
  type: "custom:fibbers-expense",
  categories: ["boodschappen", "uitjes"],
};

describe("readFinance", () => {
  const m = readFinance(hass, cfg, NOW);

  test("uses the selected plan's budgets", () => {
    expect(m.flex.map((c) => [c.key, c.budget, c.spent])).toEqual([
      ["boodschappen", 400, 240],
      ["uitjes", 160, 40],
    ]);
  });

  test("works out the period position", () => {
    expect(m.period.day).toBe(14);
    expect(m.period.daysLeft).toBe(15);
  });

  test("today's spending comes off the budget the day started with", () => {
    // (560 - 260) / 15 is 20 a day, and 20 was spent today.
    expect(m.todayPossible).toBeCloseTo(0);
    const none = readFinance(hass, { ...cfg, today_entity: "sensor.x" }, NOW);
    expect(none.todayPossible).toBeCloseTo((560 - 280) / 15);
  });

  test("missing entities read as 0, not NaN", () => {
    const empty = readFinance(hassWith({}), { type: "x" }, NOW);
    expect(empty.todayPossible).toBe(0);
    expect(empty.period.start).toEqual(new Date(2026, 1, 25));
  });
});

describe("readFinance with fibbers-bridge", () => {
  test("the bridge's pay period wins over the payday helper", () => {
    const h = hassWith({
      "input_datetime.salarisdag": ["2026-01-25", { has_date: true, day: 25 }],
      "sensor.bank_next_payday": ["2026-03-24", { period_start: "2026-02-24" }],
    });
    const m = readFinance(h, cfg, NOW);
    expect(m.period.start).toEqual(new Date(2026, 1, 24));
    expect(m.period.days).toBe(28);
    expect(m.period.day).toBe(15);
  });

  test("a custom sensor prefix", () => {
    const h = hassWith({
      "sensor.mybank_next_payday": [
        "2026-03-24",
        { period_start: "2026-02-24" },
      ],
    });
    expect(readFinance(h, cfg, NOW).period.day).toBe(14); // the payday-25 fallback
    expect(readFinance(h, { ...cfg, bank: "mybank" }, NOW).period.day).toBe(15);
  });
});
