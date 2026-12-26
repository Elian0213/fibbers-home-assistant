import { describe, expect, test } from "bun:test";

import { readDayBudget } from "./day-budget";
import { dayEvents, type DayEvent } from "./day-events";

const DAY = "2031-03-07";

const rent = (status: string) => ({
  name: "Landlord Co",
  due_date: DAY,
  amount: 400,
  status,
  group: "rent",
});

const eventsOf = (attrs: Record<string, unknown>): DayEvent[] => {
  const m = readDayBudget({
    today: { date: "2031-03-06" },
    week_from_tomorrow: { days: [{ date: DAY, holiday: "Harbour Day" }] },
    ...attrs,
  })!;
  return dayEvents(m, m.days[1]);
};

describe("dayEvents", () => {
  test("income, bills, savings and the holiday of the day, in that order", () => {
    const events = eventsOf({
      incomes: [
        { person: "Sam", next_date: DAY, amount: 87 },
        { person: "Robin", next_date: "2031-03-08", amount: 1 },
      ],
      fixed_costs_due: [rent("open"), rent("open")],
      saving: { date: DAY, amount: 350 },
    });
    expect(events.map((e) => e.kind)).toEqual([
      "income",
      "bill",
      "savings",
      "holiday",
    ]);
    expect(events[1]).toMatchObject({ bill: { group: "rent", total: 800 } });
  });

  test("a paid bill and a transfer of nothing are no events", () => {
    const events = eventsOf({
      fixed_costs_due: [rent("paid")],
      saving: { date: DAY, amount: 0 },
    });
    expect(events.map((e) => e.kind)).toEqual(["holiday"]);
  });
});
