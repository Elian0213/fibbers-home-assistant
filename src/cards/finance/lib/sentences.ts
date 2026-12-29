/* What a window says under its title: the number, and one sentence that tells what it means. */
import { t } from "@shared/i18n";

import type { Calculation } from "./calculation";
import { date, euros, monthName, signedEuros } from "./format";
import { verdict, VERDICT_TONE, type Plan } from "./insights";
import type { Tone } from "./parts";
import type { Against } from "./pay-periods";
import type { Habits } from "./savings";

export interface Says {
  number: string;
  tone: Tone;
  text: string;
}

/** "That is €9 more than usual." */
function versus(hl: unknown, more: number): string {
  if (!more) return t(hl, "money.says.usual");
  return t(hl, `money.says.${more > 0 ? "more" : "less"}`, {
    amount: euros(hl, Math.abs(more)),
  });
}

/** Spent since payday next to the plan; `now` is what a day gets today. */
export function progressSays(hl: unknown, plan: Plan, now: number): Says {
  const how = verdict(plan);
  const count = plan.days;
  const parts = [t(hl, `money.says.plan_${how}`, { count })];
  const [from, to] = [Math.round(plan.perDay), Math.round(now)];
  // A raise or a bill can move it the other way: then this isn't why.
  if ((how === "over" && to < from) || (how === "under" && to > from))
    parts.push(
      t(hl, "money.says.plan_why", {
        from: euros(hl, from),
        now: euros(hl, to),
      }),
    );
  return {
    number: euros(hl, how === "on" ? plan.spent : Math.abs(plan.difference)),
    tone: VERDICT_TONE[how],
    text: parts.join(" "),
  };
}

/** What is saved for the goal, and what is still to go. */
export function houseSays(
  hl: unknown,
  balance: number,
  goal: number,
  amounts = true,
): Says {
  const left = goal - balance;
  // Rounded down: 100% is only for a goal that is reached.
  const pct = left > 0 ? Math.max(0, Math.floor((100 * balance) / goal)) : 100;
  if (!amounts)
    return {
      number: `${pct}%`,
      tone: "savings",
      text: t(hl, "money.says.house_share"),
    };
  return {
    number: euros(hl, balance),
    tone: "savings",
    text:
      left > 0
        ? t(hl, "money.says.house", { left: euros(hl, left), pct })
        : t(hl, "money.says.house_reached"),
  };
}

/** The budget of a day to come; `busy` when something comes in or goes out. */
export const daySays = (hl: unknown, budget: number, busy: boolean): Says => ({
  number: euros(hl, budget),
  tone: budget > 0 ? "good" : "over",
  text: `${t(hl, "money.says.day")} ${t(hl, `money.says.day_${busy ? "busy" : "quiet"}`)}`,
});

/** What a day that is over cost, next to its budget. */
export function pastDaySays(
  hl: unknown,
  {
    spent,
    budget,
    complete,
  }: { spent: number; budget: number | null; complete: boolean },
): Says {
  const number = euros(hl, spent);
  if (!complete)
    return { number, tone: "plain", text: t(hl, "money.says.past_day_open") };
  if (budget == null)
    return { number, tone: "plain", text: t(hl, "money.says.past_day") };
  const over = Math.round(spent - budget);
  return {
    number,
    tone: over > 0 ? "over" : "good",
    text: t(hl, `money.says.past_day_${over > 0 ? "over" : "within"}`, {
      over: euros(hl, over),
      budget: euros(hl, budget),
    }),
  };
}

/** Every income still to come, before payday and from then on; without a known `payday` only the sum. */
export function comingInSays(
  hl: unknown,
  before: number,
  from: number,
  payday = true,
): Says {
  let when = "some";
  if (!payday) when = "total";
  else if (!from) when = "before";
  else if (!before) when = "after";
  return {
    number: signedEuros(hl, before + from),
    tone: "good",
    text: t(hl, `money.says.coming_${when}`, { amount: euros(hl, before) }),
  };
}

/** What came in, next to what is usual and what is still to come. */
export function incomeSays(
  hl: unknown,
  {
    total,
    usual,
    running = false,
    still,
  }: {
    total: number;
    usual: number | null;
    running?: boolean;
    /** Without a day when it is more than one, or late. */
    still?: { amount: number; date: string | null };
  },
): Says {
  const parts = [t(hl, `money.says.income${running ? "_so_far" : ""}`)];
  const more = Math.round(total - (usual ?? 0));
  // Before the first salary "less than usual" says nothing.
  if (usual && (total || !running)) parts.push(versus(hl, more));
  if (still)
    parts.push(
      t(hl, `money.says.income_still${still.date ? "" : "_some"}`, {
        amount: euros(hl, still.amount),
        date: still.date ? date(hl, still.date) : "",
      }),
    );
  return {
    number: signedEuros(hl, total),
    tone: "good",
    text: parts.join(" "),
  };
}

/** What a category took; `running` while the period isn't over, with the days to payday if that ends it. */
export function categorySays(
  hl: unknown,
  value: number,
  against: Against | null,
  running?: { days: number },
): Says {
  const parts = [t(hl, `money.says.spent${running ? "_so_far" : ""}`)];
  const over = against?.is === "over" || against?.is === "more";
  if (against?.is === "left")
    parts.push(
      t(hl, "money.says.leaves", {
        amount: euros(hl, against.amount),
        usual: euros(hl, against.usual),
      }),
    );
  else if (against?.is === "over" && running?.days)
    parts.push(
      t(hl, "money.says.more_to_go", {
        amount: euros(hl, against.amount),
        count: running.days,
      }),
    );
  else if (against?.is === "due")
    parts.push(
      t(hl, "money.says.due", {
        amount: euros(hl, against.amount),
        date: date(hl, against.date),
      }),
    );
  else if (against?.is === "usual") parts.push(versus(hl, 0));
  else if (against)
    parts.push(versus(hl, over ? against.amount : -against.amount));
  return {
    number: euros(hl, value),
    tone: over ? "over" : "savings",
    text: parts.join(" "),
  };
}

/** The fixed costs that are left; `perDay` is what a day keeps after them. */
export function billsSays(hl: unknown, left: number, perDay: number): Says {
  const parts = [t(hl, "money.says.bills")];
  if (left <= 0) parts.push(t(hl, "money.says.bills_none"));
  else if (perDay > 0)
    parts.push(t(hl, "money.says.bills_off", { amount: euros(hl, perDay) }));
  return { number: euros(hl, left), tone: "plain", text: parts.join(" ") };
}

/** What a period cost, and what went over usual in it. */
export function spentSays(
  hl: unknown,
  total: number,
  over: { label: string; amount: number }[],
  running: boolean,
): Says {
  const [a, b] = over.map((c) => c.label);
  const amount = euros(
    hl,
    over.reduce((sum, c) => sum + c.amount, 0),
  );
  const key = ["none", "one", "two"][over.length] ?? "many";
  return {
    number: euros(hl, total),
    tone: "savings",
    text: [
      t(hl, `money.says.spent${running ? "_so_far" : ""}`),
      t(hl, `money.says.over_${key}`, { a, b, amount, count: over.length }),
    ].join(" "),
  };
}

/** The budget of today, from what is left until payday. */
export function whySays(
  hl: unknown,
  budget: number,
  {
    remaining,
    payday,
    parts,
  }: Pick<Calculation, "remaining" | "payday" | "parts">,
): Says {
  const number = euros(hl, budget);
  if (remaining <= 0)
    return {
      number,
      tone: "over",
      text: t(hl, "money.calc.nothing", { date: date(hl, payday.date) }),
    };
  const count = parts.reduce((days, p) => days + p.days, 0);
  const raise = parts.length > 1 && parts.find((p) => p.income)?.income;
  const text = [t(hl, "money.says.why", { count })];
  if (raise)
    text.push(
      t(hl, "money.calc.raise", {
        person: raise.person,
        date: date(hl, raise.date),
      }),
    );
  return { number, tone: "good", text: text.join(" ") };
}

/** What was saved per month, next to what the plan `needs`. */
export function savingsSays(hl: unknown, habits: Habits, needs: number): Says {
  const { perPayday, made, of, periods } = habits;
  const text = [t(hl, "money.says.average")];
  if (needs > 0) {
    const one = periods.find(
      (p) => !p.partial && Math.round(p.saved) >= Math.round(needs),
    );
    let key = "some";
    if (!made) key = "none";
    else if (made === 1 && one) key = "one";
    text.push(
      t(hl, `money.says.average_${key}`, {
        amount: euros(hl, needs),
        month: one ? monthName(hl, one.start.slice(0, 7)) : "",
        made,
        of,
      }),
    );
  }
  return {
    number: euros(hl, perPayday),
    tone: perPayday < 0 ? "over" : "savings",
    text: text.join(" "),
  };
}

/** What went to savings in one pay period, and what came back. */
export const savedSays = (hl: unknown, into: number, back: number): Says => ({
  number: euros(hl, into - back),
  tone: into < back ? "over" : "savings",
  text: back
    ? t(hl, "money.says.saved_both", {
        in: euros(hl, into),
        out: euros(hl, back),
      })
    : t(hl, "money.says.saved"),
});
