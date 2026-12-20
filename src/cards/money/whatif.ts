/* ================================================================== *
 * whatif — the daily budgets fibbers-savings-target's what-if control offers
 * (sent to `bank_budget` as `per_day`).
 * ================================================================== */
import type { BankGoal } from "./bank-api";

/** Where a what-if amount comes from; the card labels it by kind. */
type WhatIfKind = "budget" | "step" | "pace" | "average";

export interface WhatIfChoice {
  value: number;
  kind: WhatIfKind;
}

const STEPS = [30, 45, 60];

/**
 * The what-if daily budgets for a goal: the budget the period started with, three
 * round steps, the current pace and the six-period average. Rounded, sorted, and
 * deduped (the first kind in that list wins a tie); missing or ≤ 0 values skipped.
 */
export function whatIfChoices(
  goal: Pick<
    BankGoal,
    "daily_budget_at_start" | "pace_per_day" | "avg_per_day_6p"
  > | null,
): WhatIfChoice[] {
  if (!goal) return [];
  const raw: [number | null | undefined, WhatIfKind][] = [
    [goal.daily_budget_at_start, "budget"],
    ...STEPS.map((s): [number, WhatIfKind] => [s, "step"]),
    [goal.pace_per_day, "pace"],
    [goal.avg_per_day_6p, "average"],
  ];
  const seen = new Map<number, WhatIfKind>();
  raw.forEach(([v, kind]) => {
    if (v == null || !Number.isFinite(v)) return;
    const value = Math.round(v);
    if (value > 0 && !seen.has(value)) seen.set(value, kind);
  });
  return [...seen]
    .map(([value, kind]) => ({ value, kind }))
    .sort((a, b) => a.value - b.value);
}
