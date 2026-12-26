/* The recorder-backed sparkline series shared by fibbers-graph and fibbers-sysmon: a
 * cached, backed-off history fetch (HistoryController) and the SVG path maths
 * (sparklinePaths). */
import type { ReactiveControllerHost } from "lit";

import { clamp, fmtNum } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

/** A measurement. Without a value: nothing was measured then. */
export interface Point {
  /** In ms. */
  t: number;
  v: number | null;
}

/** A state as the history gives it: `lu` is when, in seconds. */
export interface HistoryRow {
  s?: unknown;
  lu?: unknown;
}

/** The states of an entity between two moments, oldest first. */
export async function fetchRows(
  hass: HomeAssistant,
  entityId: string,
  from: Date,
  to = new Date(),
): Promise<HistoryRow[]> {
  const res = await hass.callWS<Record<string, HistoryRow[]>>({
    type: "history/history_during_period",
    start_time: from.toISOString(),
    end_time: to.toISOString(),
    entity_ids: [entityId],
    minimal_response: true,
    no_attributes: true,
  });
  return res?.[entityId] ?? [];
}

/** The numbers in a history with their times. A state that isn't a number has no value. */
export const timed = (rows: HistoryRow[]): Point[] =>
  rows.map(({ s, lu }) => {
    const v = s === "" || s == null ? NaN : Number(s);
    return { t: Number(lu) * 1000, v: Number.isFinite(v) ? v : null };
  });

type Known = Point & { v: number };

/**
 * The lines to draw: a point without a value ends one, and so does a step longer than `maxStep`
 * (for data that comes at a fixed pace, like statistics).
 */
export function segments(points: Point[], maxStep = Infinity): Known[][] {
  const lines: Known[][] = [];
  let open: Known[] | null = null;
  points.forEach((p) => {
    if (p.v == null) {
      open = null;
      return;
    }
    if (!open || p.t - open[open.length - 1].t > maxStep) {
      open = [];
      lines.push(open);
    }
    open.push(p as Known);
  });
  return lines;
}

/** The lowest value that held between two moments, or null. */
export function lowestBetween(
  points: Point[],
  from: number,
  to: number,
): number | null {
  const before = points.filter((p) => p.t <= from).pop();
  const found = [before, ...points.filter((p) => p.t > from && p.t <= to)]
    .map((p) => p?.v)
    .filter((v): v is number => v != null);
  return found.length ? Math.min(...found) : null;
}

/** Every time a history went from off to on, in ms. */
export const onTimes = (rows: HistoryRow[]): number[] =>
  rows
    .filter((r, i) => r.s === "on" && rows[i - 1]?.s === "off")
    .map((r) => Number(r.lu) * 1000);

/** How many of `times` fall in each of the `hours` after `from`. */
export function perHour(
  times: number[],
  from: number,
  hours: number,
): number[] {
  const counts = Array.from({ length: hours }, () => 0);
  times.forEach((time) => {
    const hour = Math.floor((time - from) / 3600e3);
    if (hour >= 0 && hour < hours) counts[hour] += 1;
  });
  return counts;
}

const MAX_BACKOFF_MS = 8000;
const SHARE_MS = 30e3;

type Recent = Map<string, { at: number; req: Promise<Point[]> }>;

// Per connection: what one Home Assistant answered says nothing about another.
const perConnection = new WeakMap<object, Recent>();
const anyConnection: Recent = new Map();

function recentOf(hass: HomeAssistant): Recent {
  const { connection } = hass;
  if (!connection) return anyConnection;
  let recent = perConnection.get(connection);
  if (!recent) perConnection.set(connection, (recent = new Map()));
  return recent;
}

/**
 * The numbers of an entity over the last `hours`. Whoever charts the same entity over
 * the same hours within half a minute (a graph and a sysmon tile, a tile and its
 * window, one card on two dashboards) shares one recorder query.
 */
export function sharedHistory(
  hass: HomeAssistant,
  entityId: string,
  hours: number,
): Promise<Point[]> {
  const recent = recentOf(hass);
  const key = `${entityId}|${hours}`;
  const now = Date.now();
  const hit = recent.get(key);
  if (hit && now - hit.at < SHARE_MS) return hit.req;
  const req = fetchRows(
    hass,
    entityId,
    new Date(now - hours * 3600e3),
    new Date(now),
  ).then(timed);
  recent.set(key, { at: now, req });
  // An empty or failed query isn't reused, so the cold-miss retry stays fast.
  const forget = (): void => {
    if (recent.get(key)?.req === req) recent.delete(key);
  };
  req.then((points) => points.some((p) => p.v != null) || forget(), forget);
  return req;
}

/**
 * One entity's numeric history over the last `hours`. Call `fetch` on every hass
 * push; it refetches only when the window is ~a 20th stale (min 60s), so a wall
 * tablet's "last 24h" curve isn't frozen at page-load. A cold miss (recorder lag)
 * retries fast (0.5s doubling); once a series exists the backoff is a flat 8s.
 * The host only needs `requestUpdate` — it re-renders when a fetch settles.
 */
export class HistoryController {
  /** The fetched (or literal) series; null until the first successful load. */
  series: number[] | null = null;

  /** The same with their times; a literal series has its place in the row as time. */
  points: Point[] | null = null;

  /** True once a fetch has finished (hit or miss) — skeleton vs "no history". */
  settled = false;

  private host: ReactiveControllerHost;

  private fetchedFor: string | null = null;

  private fetchedAt = 0;

  private lastTry = 0;

  private misses = 0;

  private gen = 0;

  constructor(host: ReactiveControllerHost) {
    this.host = host;
  }

  /**
   * Drop all bookkeeping for a new config and discard any in-flight fetch. A literal
   * series (graph's `data:`) counts as already loaded.
   * @param series — a literal series, or null to fetch
   */
  reset(series: number[] | null = null): void {
    this.series = series;
    this.points = series && series.map((v, t) => ({ t, v }));
    this.settled = series != null;
    this.fetchedFor = null;
    this.fetchedAt = 0;
    this.lastTry = 0;
    this.misses = 0;
    this.gen += 1;
  }

  /**
   * Fetch `entityId`'s history when the cache is stale and the backoff allows.
   * @param hass — the current hass
   * @param entityId — the entity to chart
   * @param hours — the window length
   */
  async fetch(
    hass: HomeAssistant | undefined,
    entityId: string,
    hours: number,
  ): Promise<void> {
    if (!hass || !hass.callWS) return;
    const now = Date.now();
    const maxAge = Math.max(60e3, (hours * 3600e3) / 20);
    if (this.fetchedFor === entityId && now - this.fetchedAt < maxAge) return;
    const backoff = this.series
      ? MAX_BACKOFF_MS
      : Math.min(500 * 2 ** this.misses, MAX_BACKOFF_MS);
    if (this.lastTry && now - this.lastTry < backoff) return;
    this.lastTry = now;
    this.gen += 1;
    const { gen } = this;
    try {
      const points = await sharedHistory(hass, entityId, hours);
      if (gen !== this.gen) return; // a newer config/fetch superseded this one
      const nums = points.map((p) => p.v).filter((v): v is number => v != null);
      if (nums.length) {
        this.series = nums;
        this.points = points;
        this.fetchedFor = entityId;
        this.fetchedAt = Date.now();
        this.misses = 0;
      } else {
        this.misses += 1;
      }
    } catch (_e) {
      if (gen === this.gen) this.misses += 1;
    } finally {
      if (gen === this.gen) {
        this.settled = true;
        this.host.requestUpdate();
      }
    }
  }
}

/**
 * The stroke and filled-area SVG paths for a series in a `width`×`height` box,
 * padded 12% top and bottom so the line never kisses the edge. Needs ≥ 2 points.
 * @param series — the values, oldest first
 * @param width — the viewBox width
 * @param height — the viewBox height
 */
export function sparklinePaths(
  series: number[],
  width: number,
  height: number,
): { line: string; area: string } {
  let min = Math.min(...series);
  let max = Math.max(...series);
  const pad = (max - min || 1) * 0.12;
  min -= pad;
  max += pad;
  const n = series.length;
  const pts = series.map(
    (v, i) =>
      `${((i / (n - 1)) * width).toFixed(1)},${(height - ((v - min) / (max - min || 1)) * height).toFixed(1)}`,
  );
  return {
    line: `M${pts.join(" L")}`,
    area: `M0,${height} L${pts.join(" L")} L${width},${height} Z`,
  };
}

/** Where and between what {@link timePaths} draws. Without it: what the points span. */
export interface PathRange {
  from?: number;
  to?: number;
  min?: number;
  max?: number;
  maxStep?: number;
}

/**
 * The stroke and filled-area SVG paths of points by their time. A gap in the data is a gap in
 * both. The last value holds until `to`. Without `min` and `max` it pads like the sparkline.
 */
export function timePaths(
  points: Point[],
  width: number,
  height: number,
  { from, to, min, max, maxStep = Infinity }: PathRange = {},
): { line: string; area: string } {
  const lines = segments(points, maxStep);
  const known = lines.flat();
  if (!known.length) return { line: "", area: "" };
  const start = from ?? known[0].t;
  const end = to ?? known[known.length - 1].t;
  const values = known.map((p) => p.v);
  const pad = (Math.max(...values) - Math.min(...values) || 1) * 0.12;
  const low = min ?? Math.min(...values) - pad;
  const high = max ?? Math.max(...values) + pad;
  // Times that say nothing, as of a literal series: by their number.
  const even = end <= start;
  const last = lines[lines.length - 1];
  const tail = last[last.length - 1];
  if (
    !even &&
    tail.t < end &&
    end - tail.t <= maxStep &&
    tail === points.at(-1)
  )
    last.push({ t: end, v: tail.v });
  const x = (p: Known): string =>
    (even
      ? (known.indexOf(p) / (known.length - 1 || 1)) * width
      : clamp((p.t - start) / (end - start), 0, 1) * width
    ).toFixed(1);
  const y = (p: Known): string =>
    (height - ((p.v - low) / (high - low || 1)) * height).toFixed(1);
  const drawn = lines.map((one) => ({
    first: x(one[0]),
    last: x(one[one.length - 1]),
    path: one.map((p) => `${x(p)},${y(p)}`).join(" L"),
  }));
  return {
    line: drawn.map((d) => `M${d.path}`).join(" "),
    area: drawn
      .map((d) => `M${d.first},${height} L${d.path} L${d.last},${height} Z`)
      .join(" "),
  };
}

/** A value with its unit, as short as it reads: "20.4°", "86%", "2 lx". */
export function reading(
  hass: HomeAssistant | undefined,
  value: number,
  unit: string,
  decimals?: number,
): string {
  const n = fmtNum(hass, value, decimals);
  if (unit.startsWith("°")) return `${n}°`;
  return unit && unit !== "%" ? `${n} ${unit}` : n + unit;
}
