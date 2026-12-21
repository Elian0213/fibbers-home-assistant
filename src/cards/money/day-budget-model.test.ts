/* Unit tests for the day-budget view model and the sensor message text. */
import { describe, expect, test } from "bun:test";

import { isTight, overBy, readDayBudget } from "./day-budget-model";
import { formatParams, messages, sensorText } from "./sensor-text";

const en = { language: "en" } as never;
const nl = { language: "nl" } as never;

const day = (date: string, budget: number, note_key = "normal") => ({
  date,
  budget,
  note_key,
  note_params: {},
});

const ATTRS = {
  today: { date: "2026-12-20", budget: 50, spent: 70, left: -20 },
  tomorrow: day("2026-12-21", 40, "tight"),
  week_from_tomorrow: {
    start: "2026-12-21",
    end: "2026-12-27",
    total: 280,
    days: [day("2026-12-21", 40), "junk", day("2026-12-22", 40)],
  },
  last_week: {
    start: "2026-12-14",
    end: "2026-12-20",
    spent: 400,
    budget: 350,
    avg_per_day: 57.14,
    days_over: 2,
    days: [{ date: "2026-12-14", spent: "60", budget: 50 }],
  },
  explanation_key: "until_income",
  explanation_params: {
    per_day: 40,
    days: 5,
    date: "2026-12-25",
    person: "Person A",
  },
};

describe("readDayBudget", () => {
  test("reads every part and drops malformed days", () => {
    const m = readDayBudget(ATTRS)!;
    expect(m.today).toEqual({
      date: "2026-12-20",
      budget: 50,
      spent: 70,
      left: -20,
    });
    expect(m.tomorrow.note.key).toBe("tight");
    expect(m.week.days.map((d) => d.date)).toEqual([
      "2026-12-21",
      "2026-12-22",
    ]);
    expect(m.lastWeek?.daysOver).toBe(2);
    expect(m.lastWeek?.days[0].spent).toBe(60);
    expect(m.explanation?.key).toBe("until_income");
  });

  test("null without today, tomorrow or the week; optional parts may go", () => {
    expect(readDayBudget({})).toBeNull();
    expect(readDayBudget({ ...ATTRS, tomorrow: null })).toBeNull();
    const m = readDayBudget({
      ...ATTRS,
      last_week: null,
      explanation_key: undefined,
    })!;
    expect(m.lastWeek).toBeNull();
    expect(m.explanation).toBeNull();
  });

  test("overBy", () => {
    expect(overBy(70, 50)).toBe(20);
    expect(overBy(30, 50)).toBe(0);
    expect(overBy(50.1, 50)).toBe(0.1);
  });
});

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

describe("isTight", () => {
  const note = (key: string) => ({ key, params: {} });
  test("a €0 day or a tight note is one to watch", () => {
    expect(
      isTight({ date: "2026-12-22", budget: 0, note: note("normal") }),
    ).toBe(true);
    expect(
      isTight({ date: "2026-12-22", budget: 35, note: note("tight") }),
    ).toBe(true);
    expect(
      isTight({ date: "2026-12-22", budget: 45, note: note("normal") }),
    ).toBe(false);
  });
});
