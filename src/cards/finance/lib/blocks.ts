/* Which color each block of a ring has. */
import type { Fill } from "@/foundation/bars";

import type { Slice, SliceKind } from "./goal-circle";

/** The blocks of the savings goal. */
export const GOAL_BLOCKS = 40;

const FILL: Record<SliceKind, Fill> = {
  next: "mintsoft",
  later: "bar2",
  reaches: "mint",
};

/** A block has the color of what is at its middle. */
export function goalBlocks(
  balance: number,
  goal: number,
  parts: Slice[],
): Fill[] {
  if (balance >= goal) return Array(GOAL_BLOCKS).fill("mint");
  const fills = Array.from({ length: GOAL_BLOCKS }, (_, n): Fill => {
    const middle = (n + 0.5) / GOAL_BLOCKS;
    if (middle <= balance / goal) return "ink";
    const part = parts.find((p) => middle > p.from && middle <= p.to);
    return part ? FILL[part.kind] : "track";
  });
  // The next transfer is what it's about, however small.
  const next = parts.find((p) => p.kind === "next" && p.to > p.from);
  const free = fills.findIndex((f) => f !== "ink");
  if (next && free >= 0 && !fills.includes("mintsoft"))
    fills[free] = "mintsoft";
  return fills;
}

/** `of` blocks filled for a share; only nothing is empty and only all of it is full. */
export function shareBlocks(
  share: number,
  of: number,
  fill: Fill,
  rest: Fill = "track",
): Fill[] {
  let full = Math.min(of - 1, Math.max(1, Math.round(share * of)));
  if (share <= 0) full = 0;
  if (share >= 1) full = of;
  return Array.from({ length: of }, (_, n) => (n < full ? fill : rest));
}
