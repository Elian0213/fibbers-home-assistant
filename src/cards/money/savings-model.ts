/* ================================================================== *
 * savings-model — reads fibbers-bridge's `sensor.household_savings` (state:
 * the balance) for the savings cards, and lays out the monthly history as
 * SVG bars: net per month around a zero line, or money in above it and
 * money out below it.
 * ================================================================== */

export interface SavingsMonth {
  /** "YYYY-MM". */
  month: string;
  in: number;
  /** Money taken out, as a positive amount. */
  out: number;
  net: number;
  balance: number;
}

export interface Savings {
  balance: number;
  goal: number | null;
  goalDate: string | null;
  progressPct: number;
  neededPerPayday: number | null;
  paydaysLeft: number | null;
  projected: number | null;
  shortfall: number;
  /** Oldest first. */
  months: SavingsMonth[];
}

type Obj = Record<string, unknown>;

const numOr = <T>(v: unknown, fallback: T): number | T => {
  const n = v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

function month(v: unknown): SavingsMonth | null {
  const m = v && typeof v === "object" ? (v as Obj) : null;
  if (!m || typeof m.month !== "string") return null;
  const inn = numOr(m.in, 0);
  const out = Math.abs(numOr(m.out, 0));
  return {
    month: m.month,
    in: inn,
    out,
    net: numOr(m.net, inn - out),
    balance: numOr(m.balance, 0),
  };
}

/** The sensor's state and attributes as a model; null without a numeric balance. */
export function readSavings(state: string, attrs: Obj): Savings | null {
  const balance = numOr(state, null);
  if (balance == null) return null;
  const goal = numOr(attrs.goal, null);
  return {
    balance,
    goal: goal && goal > 0 ? goal : null,
    goalDate: typeof attrs.goal_date === "string" ? attrs.goal_date : null,
    progressPct: numOr(attrs.progress_pct, goal ? (balance / goal) * 100 : 0),
    neededPerPayday: numOr(attrs.needed_per_payday, null),
    paydaysLeft: numOr(attrs.paydays_left, null),
    projected: numOr(attrs.projected_at_goal_date, null),
    shortfall: Math.max(0, numOr(attrs.shortfall, 0)),
    months: Array.isArray(attrs.months)
      ? attrs.months.map(month).filter((m): m is SavingsMonth => m != null)
      : [],
  };
}

export type HistoryMode = "net" | "flow";

/** One SVG bar; `tone` picks its colour. */
export interface HistoryBar {
  x: number;
  y: number;
  w: number;
  h: number;
  tone: "in" | "out" | "down";
}

/**
 * Bars for `months` in a `w` × `h` box (y grows downwards). `net`: one bar per
 * month from the zero line, `down` when negative. `flow`: money in above the
 * zero line and money out below it. `zero` is the line's y.
 */
export function historyBars(
  months: SavingsMonth[],
  mode: HistoryMode,
  w: number,
  h: number,
): { bars: HistoryBar[]; zero: number } {
  const ups = months.map((m) => (mode === "net" ? Math.max(0, m.net) : m.in));
  const downs = months.map((m) =>
    mode === "net" ? Math.max(0, -m.net) : m.out,
  );
  const top = Math.max(0, ...ups);
  const bottom = Math.max(0, ...downs);
  const span = top + bottom || 1;
  const zero = (top / span) * h;
  const slot = w / Math.max(1, months.length);
  const bw = slot * 0.6;
  const bars: HistoryBar[] = [];
  months.forEach((_, i) => {
    const x = i * slot + (slot - bw) / 2;
    const up = (ups[i] / span) * h;
    const down = (downs[i] / span) * h;
    if (up > 0) bars.push({ x, y: zero - up, w: bw, h: up, tone: "in" });
    if (down > 0)
      bars.push({
        x,
        y: zero,
        w: bw,
        h: down,
        tone: mode === "net" ? "down" : "out",
      });
  });
  return { bars, zero };
}
