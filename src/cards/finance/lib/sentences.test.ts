import { describe, expect, test } from "bun:test";

import { houseSays, progressSays } from "./sentences";

const EN = { locale: { language: "en" } };
const NL = { locale: { language: "nl" } };

const plan = (planned: number, spent: number, days = 10) => ({
  perDay: planned / days,
  days,
  planned,
  spent,
  difference: planned - spent,
});

describe("are we on plan", () => {
  test("over: what a day loses", () => {
    expect(progressSays(EN, plan(601.7, 927.96), 42.05)).toEqual({
      number: "€326",
      tone: "over",
      text: "more spent than planned in 10 days. That is why €60 a day is now €42.",
    });
  });

  test("under: what a day gains", () => {
    expect(progressSays(EN, plan(601.7, 480), 66.94)).toEqual({
      number: "€122",
      tone: "good",
      text: "less spent than planned in 10 days. That is why €60 a day is now €67.",
    });
  });

  test("a day that didn't follow, for another reason, isn't explained by it", () => {
    expect(progressSays(EN, plan(601.7, 927.96), 75).text).toBe(
      "more spent than planned in 10 days.",
    );
    expect(progressSays(EN, plan(601.7, 480), 60.2).text).toBe(
      "less spent than planned in 10 days.",
    );
  });

  test("on plan, and after one day", () => {
    expect(progressSays(EN, plan(600, 603), 60)).toEqual({
      number: "€603",
      tone: "plain",
      text: "spent in 10 days, as planned.",
    });
    expect(progressSays(EN, plan(60, 90, 1), 58).text).toStartWith(
      "more spent than planned in 1 day.",
    );
  });

  test("in Dutch", () => {
    expect(progressSays(NL, plan(601.7, 927.96), 42.05).text).toBe(
      "meer uitgegeven dan gepland in 10 dagen. Daardoor is €\u00a060 per dag nu €\u00a042.",
    );
  });
});

describe("the house", () => {
  const goal = { amount: 12000, progressPct: 62.08 };

  test("what is still to go", () => {
    expect(houseSays(EN, 7450, goal)).toEqual({
      number: "€7,450",
      tone: "savings",
      text: "saved. €4,550 to go, that is 62% done.",
    });
  });

  test("reached, and past it", () => {
    const full = { amount: 12000, progressPct: 100 };
    expect(houseSays(EN, 12000, full).text).toBe("saved. The goal is reached.");
    expect(houseSays(EN, 12500, full).text).toBe("saved. The goal is reached.");
  });

  test("nearly there is never 100% done", () => {
    expect(
      houseSays(EN, 11999, { amount: 12000, progressPct: 99.99 }).text,
    ).toBe("saved. €1 to go, that is 99% done.");
  });

  test("without amounts only the percentage", () => {
    expect(houseSays(EN, 7450, goal, false)).toEqual({
      number: "62%",
      tone: "savings",
      text: "of the goal is saved.",
    });
  });
});
