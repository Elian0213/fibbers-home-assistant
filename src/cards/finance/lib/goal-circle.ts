/* The savings goal as a circle: what is saved, then a slice for each transfer of the
 * plan, and the title that goes with how far it is. */
import type { Stage } from "./ring";
import type { PlannedMove } from "./savings";

/** Per card width from which it applies: the room for the circle and its dates. */
export const STAGES: [number, Stage][] = [
  [900, { width: 480, height: 392, size: 330, stroke: 46 }],
  [358, { width: 324, height: 272, size: 206, stroke: 32 }],
  [302, { width: 268, height: 206, size: 150, stroke: 24 }],
  [284, { width: 250, height: 188, size: 132, stroke: 22 }],
];

/** What is saved, and the transfers after the next one. */
export const SAVED = "var(--color-blue)";
export const LATER =
  "color-mix(in srgb, var(--color-blue) 70%, var(--color-card))";

export type SliceKind = "next" | "later" | "reaches";

export interface Slice {
  move: PlannedMove;
  kind: SliceKind;
  /** Shares of the goal; both 1 when the goal was reached before it. */
  from: number;
  to: number;
}

const cents = (n: number): number => Math.round(n * 100);
const share = (amount: number, goal: number): number =>
  Math.min(1, Math.max(0, amount / goal));

/** A slice per transfer still to do, clockwise from what is saved. */
export function slices(
  balance: number,
  goal: number,
  plan: PlannedMove[],
): Slice[] {
  const open = plan.filter((m) => !m.done);
  const goalAt =
    cents(balance) < cents(goal)
      ? open.findIndex((m) => cents(m.after) >= cents(goal))
      : -1;
  let from = share(balance, goal);
  return open.map((move, i) => {
    let kind: SliceKind = i ? "later" : "next";
    if (i === goalAt) kind = "reaches";
    const slice = {
      move,
      kind,
      from,
      to: Math.max(from, share(move.after, goal)),
    };
    from = slice.to;
    return slice;
  });
}

export type Milestone =
  "to_go" | "halfway" | "past_halfway" | "almost" | "reached";

const FROM: [number, Milestone][] = [
  [100, "reached"],
  [90, "almost"],
  [55, "past_halfway"],
  [45, "halfway"],
];

/** What the title says; compared in cents, so nothing is rounded up to it. */
export const milestone = (balance: number, goal: number): Milestone =>
  FROM.find(([pct]) => cents(balance) * 100 >= cents(goal) * pct)?.[1] ??
  "to_go";
