import { describe, expect, test } from "bun:test";

import {
  bridgePeriod,
  budgetStatus,
  dayBudget,
  forecast,
  forecastEnd,
  monthsTo,
  parseDay,
  payPeriod,
  reachesOn,
  schedule,
  todayPossible,
  weeklyBudget,
} from "./period";

const d = (y: number, m: number, day: number, h = 12): Date =>
  new Date(y, m - 1, day, h);

describe("payPeriod", () => {
  test("runs from payday to payday, not from the 1st", () => {
    const p = payPeriod(d(2026, 3, 10), 25);
    expect(p.start).toEqual(new Date(2026, 1, 25));
    expect(p.end).toEqual(new Date(2026, 2, 25));
    expect(p.days).toBe(28);
    expect(p.day).toBe(14);
    expect(p.daysLeft).toBe(15);
  });

  test("payday itself is day 1 of the new period", () => {
    const p = payPeriod(d(2026, 3, 25, 0), 25);
    expect(p.start).toEqual(new Date(2026, 2, 25));
    expect(p.day).toBe(1);
    expect(p.daysLeft).toBe(p.days);
  });

  test("the day before payday is the last day", () => {
    const p = payPeriod(d(2026, 3, 24, 23), 25);
    expect(p.day).toBe(p.days);
    expect(p.daysLeft).toBe(1);
  });

  test("a payday past the month's end falls on its last day", () => {
    const p = payPeriod(d(2026, 2, 28), 31);
    expect(p.start).toEqual(new Date(2026, 1, 28));
    expect(p.end).toEqual(new Date(2026, 2, 31));
    expect(p.days).toBe(31);
  });

  test("crosses the year boundary", () => {
    const p = payPeriod(d(2027, 1, 5), 25);
    expect(p.start).toEqual(new Date(2026, 11, 25));
    expect(p.end).toEqual(new Date(2027, 0, 25));
    expect(p.days).toBe(31);
  });

  test("a period spanning a DST change still counts whole days", () => {
    // Europe moves the clock on the last Sunday of March and October.
    expect(payPeriod(d(2026, 4, 1), 25).days).toBe(31);
    expect(payPeriod(d(2026, 11, 1), 25).days).toBe(31);
  });
});

describe("budgets", () => {
  test("day budget spreads what is left over the days left", () => {
    expect(dayBudget(600, 300, 10)).toBe(30);
    expect(dayBudget(600, 700, 10)).toBe(-10);
    expect(dayBudget(600, 0, 0)).toBe(600); // never divides by zero
  });

  test("schedule is the even-spread position", () => {
    expect(schedule(300, 10, 30)).toBe(100);
    expect(schedule(300, 40, 30)).toBe(300);
  });

  test("status thresholds", () => {
    expect(budgetStatus(100, 300, 100)).toBe("on_track");
    expect(budgetStatus(120, 300, 100)).toBe("tight"); // 20 over, limit is 30
    expect(budgetStatus(131, 300, 100)).toBe("over"); // more than 10% above
    expect(budgetStatus(310, 300, 300)).toBe("over"); // past the budget
  });

  test("weekly budget and today possible", () => {
    expect(weeklyBudget(100, 10)).toBe(70);
    expect(todayPossible(20, 5)).toBe(15);
    expect(todayPossible(20, 25)).toBe(0);
  });
});

describe("forecast", () => {
  test("adds the monthly saving each month up to the end", () => {
    const pts = forecast(1000, 500, d(2026, 9, 14), d(2026, 12, 1));
    expect(pts.map((p) => p.value)).toEqual([1000, 1500, 2000, 2500]);
    expect(reachesOn(pts, 2000)).toEqual(new Date(2026, 10, 1));
    expect(reachesOn(pts, 9000)).toBeNull();
  });

  test("months to a goal", () => {
    expect(monthsTo(1000, 3000, 500)).toBe(4);
    expect(monthsTo(4000, 3000, 500)).toBe(0);
    expect(monthsTo(1000, 3000, 0)).toBeNull();
  });

  test("the window ends in August of next year", () => {
    expect(forecastEnd(d(2026, 12, 14))).toEqual(new Date(2027, 7, 1));
  });
});

describe("bridgePeriod", () => {
  const hass = (state: string) => ({
    states: {
      "sensor.bank_next_payday": {
        state,
        attributes: { period_start: "2026-12-18" },
      },
    },
  });

  test("reads the period from the next-payday sensor", () => {
    const p = bridgePeriod(hass("2027-01-25"), "bank", d(2026, 12, 20));
    expect(p?.start).toEqual(new Date(2026, 11, 18));
    expect(p?.end).toEqual(new Date(2027, 0, 25));
    expect(p?.days).toBe(38);
    expect(p?.day).toBe(3);
    expect(p?.daysLeft).toBe(36);
  });

  test("clamps today into a sensor that hasn't rolled over", () => {
    const p = bridgePeriod(hass("2027-01-25"), "bank", d(2027, 1, 26));
    expect(p?.day).toBe(p?.days);
    expect(p?.daysLeft).toBe(1);
  });

  test("null without the sensor or with unusable dates", () => {
    expect(bridgePeriod({ states: {} })).toBeNull();
    expect(bridgePeriod(undefined)).toBeNull();
    expect(bridgePeriod(hass("unknown"))).toBeNull();
    expect(bridgePeriod(hass("2026-12-01"))).toBeNull();
  });

  test("another prefix", () => {
    const h = {
      states: {
        "sensor.mybank_next_payday":
          hass("2027-01-25").states["sensor.bank_next_payday"],
      },
    };
    expect(bridgePeriod(h, "mybank", d(2026, 12, 20))?.days).toBe(38);
  });

  test("parseDay takes dates and timestamps as local days", () => {
    expect(parseDay("2026-12-18")).toEqual(new Date(2026, 11, 18));
    expect(parseDay("2026-12-18T23:30:00+00:00")).toEqual(
      new Date(2026, 11, 18),
    );
    expect(parseDay("")).toBeNull();
  });
});
