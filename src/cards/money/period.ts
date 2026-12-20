/* ================================================================== *
 * period — the money maths shared by the finance cards. Pure: dates and
 * amounts in, numbers out. A pay period runs from payday to the day before the
 * next payday (not from the 1st), and every budget question is asked against it.
 * ================================================================== */

const DAY = 86400e3;

/** One pay period. `day` is today's 1-based position in it. */
export interface PayPeriod {
  start: Date;
  /** The next payday (exclusive end). */
  end: Date;
  /** Length in days. */
  days: number;
  /** Today's day in the period, 1 … days. */
  day: number;
  /** Days left including today (so it is never 0 inside the period). */
  daysLeft: number;
}

const atMidnight = (d: Date): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Payday `n` in a given month, clamped to the month's last day (the 31st in
// February is the 28th/29th).
function paydayIn(year: number, month: number, n: number): Date {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(n, last));
}

// Whole calendar days between two local midnights; rounding absorbs DST hours.
const daysBetween = (a: Date, b: Date): number =>
  Math.round((b.getTime() - a.getTime()) / DAY);

/** The pay period `now` falls in, for a payday on day `payday` of the month. */
export function payPeriod(now: Date, payday = 25): PayPeriod {
  const today = atMidnight(now);
  let start = paydayIn(today.getFullYear(), today.getMonth(), payday);
  if (start > today)
    start = paydayIn(today.getFullYear(), today.getMonth() - 1, payday);
  const end = paydayIn(start.getFullYear(), start.getMonth() + 1, payday);
  const days = daysBetween(start, end);
  const day = daysBetween(start, today) + 1;
  return { start, end, days, day, daysLeft: days - day + 1 };
}

/** Just the part of hass {@link bridgePeriod} reads. */
interface StatesOnly {
  states: Record<
    string,
    { state: string; attributes: Record<string, unknown> } | undefined
  >;
}

/** "2026-12-18" (or a full ISO timestamp) → that local midnight; null when unparseable. */
export function parseDay(s: unknown): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? ""));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * The pay period from fibbers-bridge's `sensor.<prefix>_next_payday` (state = next
 * payday, `period_start` attribute = this period's payday), or null without it.
 * Today's position is counted from `now`, clamped into the period, so a sensor
 * that hasn't rolled over yet still gives a sane day.
 */
export function bridgePeriod(
  hass: StatesOnly | undefined,
  prefix = "bank",
  now = new Date(),
): PayPeriod | null {
  const st = hass?.states[`sensor.${prefix}_next_payday`];
  if (!st) return null;
  const start = parseDay(st.attributes.period_start);
  const end = parseDay(st.state);
  if (!start || !end || end <= start) return null;
  const days = daysBetween(start, end);
  const day = Math.min(
    days,
    Math.max(1, daysBetween(start, atMidnight(now)) + 1),
  );
  return { start, end, days, day, daysLeft: days - day + 1 };
}

/** What may still be spent per day: the flexible budget left over the days left. */
export const dayBudget = (
  flexBudget: number,
  flexSpent: number,
  daysLeft: number,
): number => (flexBudget - flexSpent) / Math.max(1, daysLeft);

/** Where spending "should" be today if the budget were spread evenly. */
export const schedule = (budget: number, day: number, days: number): number =>
  budget * (Math.min(day, days) / Math.max(1, days));

export type BudgetStatus = "on_track" | "tight" | "over";

/**
 * "Op schema" up to the schedule, "Krap" up to 10% of the budget above it, "Over
 * budget" past that or past the budget itself.
 */
export function budgetStatus(
  spent: number,
  budget: number,
  sched: number,
): BudgetStatus {
  if (spent > budget || spent > sched + budget * 0.1) return "over";
  if (spent > sched) return "tight";
  return "on_track";
}

/** A rolling week's budget: what is left, spread over the days left, times seven. */
export const weeklyBudget = (left: number, daysLeft: number): number =>
  (left / Math.max(1, daysLeft)) * 7;

/** "Vandaag mogelijk": today's day budget minus what was spent today, never below 0. */
export const todayPossible = (day: number, todaySpent: number): number =>
  Math.max(0, day - todaySpent);

/** One month of a savings projection. */
export interface ForecastPoint {
  date: Date;
  value: number;
}

/**
 * Savings month by month from `from` up to and including `until`, starting at
 * `balance` and adding `perMonth` on every payday.
 */
export function forecast(
  balance: number,
  perMonth: number,
  from: Date,
  until: Date,
): ForecastPoint[] {
  const out: ForecastPoint[] = [];
  const d = new Date(from.getFullYear(), from.getMonth(), 1);
  let value = balance;
  while (d <= until) {
    out.push({ date: new Date(d), value });
    value += perMonth;
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

/** The first month a projection reaches `goal`, or null when it doesn't. */
export const reachesOn = (points: ForecastPoint[], goal: number): Date | null =>
  points.find((p) => p.value >= goal)?.date ?? null;

/** Months from `from` until `goal` at `perMonth`; 0 when already there, null never. */
export function monthsTo(
  balance: number,
  goal: number,
  perMonth: number,
): number | null {
  if (balance >= goal) return 0;
  if (perMonth <= 0) return null;
  return Math.ceil((goal - balance) / perMonth);
}

/** The end of the forecast window: August of next year. */
export const forecastEnd = (now: Date): Date =>
  new Date(now.getFullYear() + 1, 7, 1);
