import { describe, expect, test } from "bun:test";

import type { PastDayResult } from "../bank-api";
import {
  dayLabel,
  daysOf,
  dayState,
  isOldest,
  rangeText,
  scaleOf,
  shownFirst,
  swipeStep,
  weekRange,
  weekTitle,
} from "./weeks";

const TODAY = "2031-03-03";
const text = (today: string, back: number, hl: unknown = "en") =>
  rangeText(hl, weekRange(today, back), today);

const DAY: PastDayResult = {
  date: "2031-03-01",
  spent: 64,
  complete: true,
  budget: 60,
  within: false,
  categories: [],
  unbooked: 0,
};

describe("the days of a view", () => {
  test("every step is the seven days right before, so none is skipped or shown twice", () => {
    const seen = [6, 5, 4, 3, 2, 1, 0].flatMap((back) =>
      daysOf(weekRange(TODAY, back)),
    );
    expect(new Set(seen).size).toBe(49);
    expect([...seen].sort()).toEqual(seen);
    expect(weekRange(TODAY, 0).start).toBe(TODAY);
    expect(weekRange(TODAY, 1)).toEqual({
      start: "2031-02-24",
      end: "2031-03-02",
    });
  });

  test("the days the clock changes are one day like any other", () => {
    for (const today of ["2031-04-02", "2031-10-29"])
      expect(new Set(daysOf(weekRange(today, 1))).size).toBe(7);
  });

  test("the oldest view has the first day with payments in it", () => {
    const range = weekRange(TODAY, 2);
    expect(isOldest(range, "2031-02-16")).toBe(false);
    expect(isOldest(range, "2031-02-17")).toBe(true);
    expect(isOldest(range, "2031-02-20")).toBe(true);
    // Not known yet, and no payments at all.
    expect(isOldest(range, undefined)).toBe(false);
    expect(isOldest(range, null)).toBe(true);
  });
});

describe("what a view is called", () => {
  test("a range in one month, over two and over a year", () => {
    expect(text(TODAY, 0)).toBe("3 – 9 Mar");
    expect(text(TODAY, 1)).toBe("24 Feb – 2 Mar");
    expect(text("2031-01-04", 1)).toBe("28 Dec 2030 – 3 Jan");
    expect(text("2031-01-04", 2)).toBe("21 – 27 Dec 2030");
    expect(text("2031-01-04", 5)).toBe("30 Nov – 6 Dec 2030");
    expect(text("2030-12-28", 0)).toBe("28 Dec – 3 Jan 2031");
    expect(text(TODAY, 1, "nl")).toBe("24 feb – 2 mrt");
  });

  test("the title and the line below it", () => {
    expect(weekTitle("en", TODAY, 0, null)).toEqual({
      title: "Next 7 days",
      sub: "3 – 9 Mar",
    });
    expect(weekTitle("en", TODAY, 1, 478.53)).toEqual({
      title: "Last 7 days",
      sub: "24 Feb – 2 Mar · €479 spent",
    });
    expect(weekTitle("en", TODAY, 2, 377)).toEqual({
      title: "17 – 23 Feb",
      sub: "€377 spent",
    });
    // The amount comes with the days.
    expect(weekTitle("en", TODAY, 1, null).sub).toBe("24 Feb – 2 Mar");
    expect(weekTitle("nl", TODAY, 1, 286)).toEqual({
      title: "Afgelopen 7 dagen",
      sub: "24 feb – 2 mrt · €\u00a0286 uitgegeven",
    });
  });
});

describe("how a day did", () => {
  test("the bridge's own verdict, not the rounded-box amounts", () => {
    expect(dayState(DAY)).toBe("over");
    expect(dayState({ ...DAY, within: true })).toBe("within");
    expect(dayState({ ...DAY, budget: null, within: null })).toBe("quiet");
    expect(dayState({ ...DAY, complete: false, within: null })).toBe("open");
    // More came back than went out: no sign.
    expect(dayState({ ...DAY, spent: -12, within: true })).toBe("quiet");
  });

  test("a day's full name", () => {
    const label = (d: Partial<PastDayResult>, hl = "en") =>
      dayLabel(hl, "Saturday 1 March", { ...DAY, ...d });
    expect(label({})).toBe("Saturday 1 March, €64 spent, over budget");
    expect(label({ within: null })).toBe("Saturday 1 March, €64 spent");
    expect(label({ complete: false })).toBe(
      "Saturday 1 March, €64 spent, not complete",
    );
  });

  test("a day's name has what it shows, in that order, and then the rest", () => {
    const long = "Monday 3 March";
    expect(shownFirst(["Mon 3", "€42"], [long, "€42", "Rent −€845"])).toBe(
      `Mon 3 €42, ${long}, Rent −€845`,
    );
    expect(
      shownFirst(["Today", "€42", "Rent −€845"], [long, "€42", "Rent −€845"]),
    ).toBe(`Today €42 Rent −€845, ${long}`);
    expect(shownFirst(["Mon 3", "1.9k"], [long, "€1,923", ""])).toBe(
      `Mon 3 1.9k, ${long}, €1,923`,
    );
    expect(shownFirst(["Sat 1", "€64", ""], [`${long}, €64 spent`])).toBe(
      `Sat 1 €64, ${long}, €64 spent`,
    );
  });
});

test("a swipe is far enough, and more sideways than up or down", () => {
  expect(swipeStep(50, 10)).toBe(1);
  expect(swipeStep(-80, 79)).toBe(-1);
  expect(swipeStep(49, 0)).toBe(0);
  expect(swipeStep(60, 60)).toBe(0);
  expect(swipeStep(-70, -200)).toBe(0);
  expect(swipeStep(0, 0)).toBe(0);
});

describe("the scale", () => {
  const cuts = (amounts: number[], usual: number | null) => {
    const { top, cut } = scaleOf(amounts, usual);
    return { top, cut: amounts.filter(cut) };
  };

  test("one expensive day stops at three usual days", () => {
    expect(cuts([310, 155, 70, 95, 0, 8, 25], 60)).toEqual({
      top: 180,
      cut: [310],
    });
  });

  test("exactly three usual days is not cut off, a cent more is", () => {
    expect(cuts([180, 20], 60)).toEqual({ top: 180, cut: [] });
    expect(cuts([180.01, 20], 60)).toEqual({ top: 180, cut: [180.01] });
  });

  test("a small usual day cuts off every day above it", () => {
    expect(cuts([40, 16, 15, 3], 5)).toEqual({ top: 15, cut: [40, 16] });
    expect(cuts([0, 0], 0.1)).toEqual({ top: 1, cut: [] });
  });

  test("nothing changes below the limit, or without a usual day", () => {
    expect(cuts([140, 29], 90)).toEqual({ top: 140, cut: [] });
    expect(cuts([20, 29], 90)).toEqual({ top: 90, cut: [] });
    expect(cuts([310, 8], null)).toEqual({ top: 310, cut: [] });
    expect(cuts([0, -5], null)).toEqual({ top: 1, cut: [] });
  });
});
