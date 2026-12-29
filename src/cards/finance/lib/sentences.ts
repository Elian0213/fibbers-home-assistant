/* What a window says under its title: the number, and one sentence that tells what it means. */
import { t } from "@shared/i18n";

import { euros } from "./format";
import { verdict, VERDICT_TONE, type Plan } from "./insights";
import type { Tone } from "./parts";

export interface Says {
  number: string;
  tone: Tone;
  text: string;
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
  goal: { amount: number; progressPct: number },
  amounts = true,
): Says {
  const left = goal.amount - balance;
  // Rounded down: 100% is only for a goal that is reached.
  const pct = left > 0 ? Math.floor(goal.progressPct) : 100;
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
