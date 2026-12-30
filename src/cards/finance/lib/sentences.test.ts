import { describe, expect, test } from "bun:test";

import {
  billsSays,
  categorySays,
  comingInSays,
  daySays,
  houseSays,
  incomeSays,
  pastDaySays,
  progressSays,
  savedSays,
  savingsSays,
  spentSays,
  whySays,
} from "./sentences";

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
  const goal = 12000;

  test("what is still to go", () => {
    expect(houseSays(EN, 7450, goal)).toEqual({
      number: "€7,450",
      tone: "savings",
      text: "saved. €4,550 to go, that is 62% done.",
    });
  });

  test("reached, and past it", () => {
    expect(houseSays(EN, 12000, goal).text).toBe("saved. The goal is reached.");
    expect(houseSays(EN, 12500, goal).text).toBe("saved. The goal is reached.");
  });

  test("nearly there is never 100% done", () => {
    expect(houseSays(EN, 11995, goal).text).toBe(
      "saved. €5 to go, that is 99% done.",
    );
    // Not even a euro is still not all of it.
    expect(houseSays(EN, 11999.8, goal).text).toBe(
      "saved. €0 to go, that is 99% done.",
    );
  });

  test("below zero is nothing yet", () => {
    expect(houseSays(EN, -50, goal).text).toBe(
      "saved. €12,050 to go, that is 0% done.",
    );
  });

  test("without amounts only the percentage", () => {
    expect(houseSays(EN, 7450, goal, false)).toEqual({
      number: "62%",
      tone: "savings",
      text: "of the goal is saved.",
    });
  });
});

describe("a day to come", () => {
  test("with something in it, and without", () => {
    expect(daySays(EN, 42.05, true)).toEqual({
      number: "€42",
      tone: "good",
      text: "to spend that day. Everything below is already counted in it.",
    });
    expect(daySays(EN, 42.05, false).text).toBe(
      "to spend that day. No income or fixed costs are expected.",
    );
  });

  test("nothing to spend", () => {
    expect(daySays(EN, 0, true).tone).toBe("over");
  });
});

describe("a day that is over", () => {
  const day = { spent: 83.3, budget: 60.17 as number | null, complete: true };

  test("over and within its budget", () => {
    expect(pastDaySays(EN, day)).toEqual({
      number: "€83",
      tone: "over",
      text: "spent, €23 more than the €60 of that day.",
    });
    expect(pastDaySays(EN, { ...day, spent: 20 })).toEqual({
      number: "€20",
      tone: "good",
      text: "spent of the €60 of that day.",
    });
  });

  test("less than a euro over is within", () => {
    expect(pastDaySays(EN, { ...day, spent: 60.5 }).tone).toBe("good");
  });

  test("not complete isn't judged, and neither is a day without a budget", () => {
    expect(pastDaySays(EN, { ...day, complete: false })).toEqual({
      number: "€83",
      tone: "plain",
      text: "spent so far. More payments can still come in.",
    });
    expect(pastDaySays(EN, { ...day, budget: null })).toEqual({
      number: "€83",
      tone: "plain",
      text: "spent.",
    });
  });
});

describe("what still comes in", () => {
  test("some of it before payday, all of it, none of it", () => {
    expect(comingInSays(EN, 87, 3757)).toEqual({
      number: "+€3,844",
      tone: "good",
      text: "in total. €87 of it comes before payday.",
    });
    expect(comingInSays(EN, 87, 0).text).toBe("in total, all before payday.");
    expect(comingInSays(EN, 0, 3757).text).toBe(
      "in total, all from payday on.",
    );
    // No payday is known, so nothing is before or after it.
    expect(comingInSays(EN, 0, 3757, false).text).toBe("in total.");
  });
});

describe("money in", () => {
  test("less, more and as usual", () => {
    expect(incomeSays(EN, { total: 3793.5, usual: 3912 })).toEqual({
      number: "+€3,794",
      tone: "good",
      text: "came in. That is €118 less than usual.",
    });
    expect(incomeSays(EN, { total: 4104, usual: 3912 }).text).toBe(
      "came in. That is €192 more than usual.",
    );
    expect(incomeSays(EN, { total: 3912.3, usual: 3912 }).text).toBe(
      "came in. That is as usual.",
    );
    expect(incomeSays(EN, { total: 100, usual: null }).text).toBe("came in.");
  });

  test("while the period runs: so far, and what still comes", () => {
    const still = { amount: 87, date: "2031-03-07" };
    expect(
      incomeSays(EN, { total: 3793.5, usual: 3912, running: true, still }).text,
    ).toBe(
      "came in so far. That is €118 less than usual. €87 still comes on 7 Mar.",
    );
    // Several incomes, or one that is late: there is no one day to name.
    expect(
      incomeSays(EN, {
        total: 3793.5,
        usual: null,
        running: true,
        still: { amount: 1637, date: null },
      }).text,
    ).toBe("came in so far. €1,637 still comes before payday.");
    expect(incomeSays(EN, { total: 0, usual: 3912, running: true }).text).toBe(
      "came in so far.",
    );
  });
});

describe("a category", () => {
  test("while the period runs", () => {
    expect(
      categorySays(EN, 136.35, { is: "over", amount: 9 }, { days: 18 }),
    ).toEqual({
      number: "€136",
      tone: "over",
      text: "spent so far. That is €9 more than usual, with 18 days to go.",
    });
    expect(
      categorySays(
        EN,
        371.4,
        { is: "left", amount: 57, usual: 428 },
        { days: 18 },
      ),
    ).toEqual({
      number: "€371",
      tone: "savings",
      text: "spent so far. That leaves €57 of the usual €428.",
    });
  });

  test("once it is over", () => {
    expect(categorySays(EN, 173, { is: "more", amount: 45 })).toEqual({
      number: "€173",
      tone: "over",
      text: "spent. That is €45 more than usual.",
    });
    expect(categorySays(EN, 50, { is: "less", amount: 78 }).text).toBe(
      "spent. That is €78 less than usual.",
    );
    expect(categorySays(EN, 128, { is: "usual" }).text).toBe(
      "spent. That is as usual.",
    );
    expect(categorySays(EN, 20, null).text).toBe("spent.");
  });

  test("a cost that still has to come", () => {
    expect(
      categorySays(
        EN,
        0,
        { is: "due", amount: 845, date: "2031-03-07" },
        { days: 18 },
      ),
    ).toEqual({
      number: "€0",
      tone: "savings",
      text: "spent so far. €845 still has to be paid, on 7 Mar.",
    });
  });

  test("a running month, of which the end is another day than payday", () => {
    expect(
      categorySays(EN, 136, { is: "over", amount: 9 }, { days: 0 }).text,
    ).toBe("spent so far. That is €9 more than usual.");
  });

  test("one day to go", () => {
    expect(
      categorySays(EN, 136, { is: "over", amount: 9 }, { days: 1 }).text,
    ).toEndWith("with 1 day to go.");
  });
});

describe("the fixed costs", () => {
  test("still to pay, and nothing left", () => {
    expect(billsSays(EN, 1098.99, 42.05)).toEqual({
      number: "€1,099",
      tone: "plain",
      text: "still to pay. It is already taken off your €42 a day.",
    });
    expect(billsSays(EN, 1098.99, 0).text).toBe("still to pay.");
    expect(billsSays(EN, 0, 42.05).text).toBe(
      "still to pay. Everything of this period is paid.",
    );
  });
});

describe("where it went", () => {
  const over = (label: string, amount: number) => ({ label, amount });

  test("nothing, one, two or more over usual", () => {
    expect(spentSays(EN, 958.96, [], true)).toEqual({
      number: "€959",
      tone: "savings",
      text: "spent so far. Nothing is over usual.",
    });
    expect(spentSays(EN, 958.96, [over("Shopping", 35)], true).text).toBe(
      "spent so far. Shopping is €35 over usual.",
    );
    const two = [over("Shopping", 35), over("Eating out", 9)];
    expect(spentSays(EN, 958.96, two, true).text).toBe(
      "spent so far. Shopping and Eating out are €44 over usual together.",
    );
    expect(spentSays(EN, 958.96, [...two, over("Rent", 1)], false).text).toBe(
      "spent. 3 categories are €45 over usual together.",
    );
  });
});

describe("why this amount", () => {
  const part = (days: number, person?: string) => ({
    start: "2031-03-03",
    end: "2031-03-06",
    days,
    perDay: 42.05,
    income: person ? { date: "2031-03-07", person } : null,
  });
  const sum = {
    remaining: 756.9,
    payday: { date: "2031-03-21", person: "Sam" },
  };

  test("what is left over the days", () => {
    expect(whySays(EN, 42.05, { ...sum, parts: [part(18)] })).toEqual({
      number: "€42",
      tone: "good",
      text: "This is what is left, shared over the 18 days until payday.",
    });
  });

  test("less until an income is in", () => {
    const parts = [part(4, "Robin"), part(14)];
    expect(whySays(EN, 32.25, { ...sum, parts }).text).toBe(
      "This is what is left, shared over the 18 days until payday. Less until 7 Mar, because Robin's income is not in yet.",
    );
  });

  test("nothing is left", () => {
    expect(
      whySays(EN, 0, { ...sum, remaining: -84.2, parts: [part(18)] }),
    ).toEqual({
      number: "€0",
      tone: "over",
      text: "Nothing is free to spend until 21 Mar.",
    });
  });
});

describe("saved per month", () => {
  const habits = (saved: number[], made: number) => ({
    perPayday: 483,
    reachedOn: "2031-12-19",
    made,
    of: saved.length,
    periods: saved.map((amount, i) => ({
      start: `2030-${String(9 + i).padStart(2, "0")}-21`,
      saved: amount,
      partial: false,
    })),
  });

  test("one month made it, none, or some", () => {
    expect(savingsSays(EN, habits([400, 300, 1000], 1), 600)).toEqual({
      number: "€483",
      tone: "savings",
      text: "a month on average. The plan needs €600, and only November made that.",
    });
    expect(savingsSays(EN, habits([400, 300], 0), 600).text).toBe(
      "a month on average. The plan needs €600, and no month made that yet.",
    );
    expect(savingsSays(EN, habits([700, 300, 1000], 2), 600).text).toBe(
      "a month on average. The plan needs €600, and 2 of 3 months made that.",
    );
  });

  test("the last pay period before the goal needs nothing more", () => {
    expect(savingsSays(EN, habits([400], 1), 0).text).toBe(
      "a month on average.",
    );
  });

  test("the running month doesn't count as the one that made it", () => {
    const h = habits([400, 1000], 0);
    h.periods[1].partial = true;
    expect(savingsSays(EN, h, 600).text).toContain("no month made that yet");
  });
});

describe("saved in one pay period", () => {
  test("in, out and nothing", () => {
    expect(savedSays(EN, 1000, 0)).toEqual({
      number: "€1,000",
      tone: "savings",
      text: "went to savings.",
    });
    expect(savedSays(EN, 1000, 200).text).toBe(
      "went to savings: €1,000 in and €200 out.",
    );
    expect(savedSays(EN, 0, 200)).toMatchObject({
      number: "\u2212€200",
      tone: "over",
    });
  });
});
