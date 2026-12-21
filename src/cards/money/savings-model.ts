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
  /** Average put in per payday, as the projection counts it (newer bridge). */
  avgPerPayday: number | null;
  /** In and out since the first deposit (newer bridge). */
  totalIn: number | null;
  totalOut: number | null;
  /** Taken out so far this month (newer bridge). */
  withdrawnThisMonth: number | null;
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
    avgPerPayday: numOr(attrs.avg_per_payday, null),
    totalIn: numOr(attrs.total_in, null),
    totalOut: numOr(attrs.total_out, null),
    withdrawnThisMonth: numOr(attrs.withdrawn_this_month, null),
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

/** A value over (or, for a negative net, under) a bar; `zero` shows muted. */
export interface HistoryLabel {
  /** Centre x of the bar. */
  x: number;
  /** Text baseline. */
  y: number;
  value: number;
  zero: boolean;
}

/** Room kept free above and below the bars for their labels. */
export interface HistoryPad {
  top: number;
  bottom: number;
}

/**
 * Bars for `months` in a `w` × `h` box (y grows downwards), inside `pad`.
 * `net`: one bar per month from the zero line, `down` when negative, its
 * value above a positive bar and below a negative one. `flow`: money in and
 * money out side by side, both growing up from the zero line, each value
 * above its own bar. `zero` is the line's y.
 */
export function historyBars(
  months: SavingsMonth[],
  mode: HistoryMode,
  w: number,
  h: number,
  pad: HistoryPad = { top: 0, bottom: 0 },
): { bars: HistoryBar[]; labels: HistoryLabel[]; zero: number } {
  const net = mode === "net";
  const ups = months.map((m) => (net ? Math.max(0, m.net) : m.in));
  const downs = months.map((m) => (net ? Math.max(0, -m.net) : m.out));
  const top = net ? Math.max(0, ...ups) : Math.max(0, ...ups, ...downs);
  const bottom = net ? Math.max(0, ...downs) : 0;
  const span = top + bottom || 1;
  const plot = Math.max(0, h - pad.top - pad.bottom);
  const zero = pad.top + (top / span) * plot;
  const slot = w / Math.max(1, months.length);
  const bars: HistoryBar[] = [];
  const labels: HistoryLabel[] = [];
  const label = (x: number, y: number, value: number): void => {
    labels.push({ x, y, value, zero: Math.round(value) === 0 });
  };
  months.forEach((m, i) => {
    const up = (ups[i] / span) * plot;
    const down = (downs[i] / span) * plot;
    if (net) {
      const bw = slot * 0.6;
      const x = i * slot + (slot - bw) / 2;
      if (up > 0) bars.push({ x, y: zero - up, w: bw, h: up, tone: "in" });
      if (down > 0) bars.push({ x, y: zero, w: bw, h: down, tone: "down" });
      const below = m.net < 0 && Math.round(m.net) !== 0;
      label(x + bw / 2, below ? zero + down + 12 : zero - up - 4, m.net);
      return;
    }
    const bw = slot * 0.34;
    const gap = slot * 0.04;
    const xi = i * slot + slot / 2 - gap / 2 - bw;
    const xo = i * slot + slot / 2 + gap / 2;
    if (up > 0) bars.push({ x: xi, y: zero - up, w: bw, h: up, tone: "in" });
    if (down > 0)
      bars.push({ x: xo, y: zero - down, w: bw, h: down, tone: "out" });
    label(xi + bw / 2, zero - up - 4, m.in);
    label(xo + bw / 2, zero - down - 4, -m.out);
  });
  return { bars, labels, zero };
}

/**
 * A bar label: "3,0k", "12,5k", "580", "−580", "0" — thousands with one
 * decimal, and a real minus sign.
 * @param lang — the locale, e.g. "nl"
 */
export function compactEuro(n: number, lang = "nl"): string {
  const abs = Math.abs(n);
  const rounded = Math.round(abs);
  if (rounded === 0) return "0";
  const text =
    abs >= 1000
      ? `${(abs / 1000).toLocaleString(lang, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })}k`
      : rounded.toLocaleString(lang);
  return n < 0 ? `−${text}` : text;
}

/** The month to show first: the current one ("YYYY-MM" of `today`), else the last. */
export function defaultMonth(months: SavingsMonth[], today: string): number {
  const i = months.findIndex((m) => m.month === today.slice(0, 7));
  return i >= 0 ? i : months.length - 1;
}

/** Where a tooltip sits over slot `i` of `n`: from the left edge, the right, or centred. */
export function tipAnchor(i: number, n: number): "start" | "end" | "center" {
  const edge = n <= 3 ? 1 : 2;
  if (i < edge) return "start";
  if (i >= n - edge) return "end";
  return "center";
}

/** How the projection and the shortfall add up, for the explain variant. */
export interface SavingsExplain {
  saved: number;
  goal: number;
  goalDate: string | null;
  paydaysLeft: number;
  /** Average per payday the projection assumes. */
  avg: number;
  /** paydaysLeft × avg. */
  expectedExtra: number;
  /** saved + expectedExtra. */
  projected: number;
  /** goal − projected, at least 0. */
  shortfall: number;
  totalIn: number;
  totalOut: number;
  /** The first month with money in ("YYYY-MM"), or null. */
  since: string | null;
  withdrawnThisMonth: number;
  /** (goal − saved) ÷ paydaysLeft. */
  needed: number;
  /** needed − avg: how much more per payday than now; 0 when on track. */
  moreThanNow: number;
}

const cents = (n: number): number => Math.round(n * 100) / 100;

/**
 * The projection as a sum: saved + paydays × average = expected, and goal −
 * expected = short. Uses the bridge attributes avg_per_payday, total_in,
 * total_out and withdrawn_this_month when it sends them; otherwise the
 * average is (projected − saved) ÷ paydays and the totals come from months.
 * Null without a goal or a projection to explain.
 * @param today — "YYYY-MM-DD", for this month's withdrawals
 */
export function explainSavings(
  s: Savings,
  today: string,
): SavingsExplain | null {
  if (!s.goal) return null;
  const paydays = Math.max(0, s.paydaysLeft ?? 0);
  let avg = s.avgPerPayday;
  if (avg == null && s.projected != null && paydays > 0)
    avg = (s.projected - s.balance) / paydays;
  if (avg == null && s.projected == null) return null;
  avg = avg ?? 0;
  const expectedExtra = paydays * avg;
  const projected = s.balance + expectedExtra;
  const sum = (pick: (m: SavingsMonth) => number): number =>
    s.months.reduce((a, m) => a + pick(m), 0);
  const thisMonth = s.months.find((m) => m.month === today.slice(0, 7));
  const left = Math.max(0, s.goal - s.balance);
  const needed =
    paydays > 0 ? left / paydays : Math.max(0, s.neededPerPayday ?? left);
  return {
    saved: s.balance,
    goal: s.goal,
    goalDate: s.goalDate,
    paydaysLeft: paydays,
    avg: cents(avg),
    expectedExtra: cents(expectedExtra),
    projected: cents(projected),
    shortfall: cents(Math.max(0, s.goal - projected)),
    totalIn: cents(s.totalIn ?? sum((m) => m.in)),
    totalOut: cents(Math.abs(s.totalOut ?? sum((m) => m.out))),
    since: s.months.find((m) => m.in > 0)?.month ?? null,
    withdrawnThisMonth: cents(
      Math.abs(s.withdrawnThisMonth ?? thisMonth?.out ?? 0),
    ),
    needed: cents(needed),
    moreThanNow: cents(Math.max(0, needed - avg)),
  };
}
