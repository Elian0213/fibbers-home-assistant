import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import { dailyTotals, planSlug, readFinance } from "./model";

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
  "input_number.inkomen_plan": ["3000"],
  "input_number.spaargeld": ["10000"],
  "input_number.spaardoel_1": ["20000"],
  "input_number.budget_wonen_realistisch": ["1000"],
  "input_number.budget_boodschappen_realistisch": ["400"],
  "input_number.budget_boodschappen_zoals_nu": ["600"],
  "input_number.budget_uitjes_realistisch": ["160"],
  "sensor.uitgaven_wonen_periode": ["1000"],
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
  type: "custom:fibbers-finance-overview",
  categories: ["boodschappen", "uitjes"],
  fixed_categories: ["wonen"],
};

describe("readFinance", () => {
  const m = readFinance(hass, cfg, NOW);

  test("uses the selected plan's budgets", () => {
    expect(m.plan).toBe("Realistisch");
    expect(m.flexBudget).toBe(560);
    expect(m.fixedBudget).toBe(1000);
    expect(m.planSaving).toBe(3000 - 1560);
  });

  test("works out the period position and day budget", () => {
    expect(m.period.day).toBe(14);
    expect(m.period.daysLeft).toBe(15);
    expect(m.flexSpent).toBe(280);
    // 20 of the 280 was spent today; the day budget is set before that.
    expect(m.dayBudget).toBeCloseTo((560 - 260) / 15);
    expect(m.schedule).toBe(280);
    expect(m.status).toBe("on_track");
  });

  test("today's spending comes from today's transactions", () => {
    expect(m.todaySpent).toBe(20);
    // 20 per day, 20 already spent today → nothing more today.
    expect(m.todayPossible).toBeCloseTo(0);
  });

  test("another plan's saving is available for the forecast", () => {
    expect(m.savingFor("Zoals nu")).toBe(3000 - 600);
  });

  test("missing entities read as 0, not NaN", () => {
    const empty = readFinance(hassWith({}), { type: "x" }, NOW);
    expect(empty.income).toBe(0);
    expect(empty.plan).toBe("Zoals nu");
    expect(empty.period.start).toEqual(new Date(2026, 1, 25));
  });
});

test("planSlug", () => {
  expect(planSlug("Zoals nu")).toBe("zoals_nu");
  expect(planSlug("Minimaal")).toBe("minimaal");
});

test("dailyTotals buckets per day, oldest first", () => {
  const t = dailyTotals(
    [
      { date: "2026-03-10", amount: 5 },
      { date: "2026-03-10T09:00:00", amount: 5 },
      { date: "2026-03-08", amount: 3 },
    ],
    NOW,
    3,
  );
  expect(t.map((x) => x.total)).toEqual([3, 0, 10]);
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
