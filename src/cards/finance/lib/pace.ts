/* What was saved in each pay period as bars from zero, next to the line of what the
 * plan needs. */
import type { SavedPeriod } from "./savings";

/** Made what the plan needs, not made, still running, or more taken out than put in. */
export type PaceKind = "made" | "short" | "open" | "taken";

export interface PaceBar extends SavedPeriod {
  kind: PaceKind;
  /** Share of the highest of the bars and the line. */
  height: number;
}

// In whole euros, as they are shown and as the bridge counts them.
function kindOf({ saved, partial }: SavedPeriod, needed: number): PaceKind {
  if (saved <= -0.5) return "taken";
  if (Math.round(saved) >= Math.round(needed)) return "made";
  return partial ? "open" : "short";
}

export function paceBars(
  periods: SavedPeriod[],
  needed: number,
): { bars: PaceBar[]; line: number } {
  const top = Math.max(1, needed, ...periods.map((p) => p.saved));
  return {
    bars: periods.map((p) => ({
      ...p,
      kind: kindOf(p, needed),
      height: Math.max(0, p.saved) / top,
    })),
    line: needed / top,
  };
}
