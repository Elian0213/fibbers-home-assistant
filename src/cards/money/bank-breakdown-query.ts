/* ================================================================== *
 * bank-breakdown-query — the pure side of fibbers-bank-breakdown: presets, the
 * card config → `bank_query` request, the range to compare with, the pivot for
 * the table view and the "boven/binnen verdeling" verdict.
 * ================================================================== */
import type {
  BankDimension,
  BankKind,
  BankPeriodRow,
  BankQueryRequest,
  BankQueryResult,
  BankQueryRow,
  BankRange,
} from "./bank-api";
import { addDays, daysBetween, monthStart } from "./bank-format";
import { FIXED_CATEGORIES, type FinanceConfig } from "./model";

export type BreakdownView = "list" | "bars" | "table";
export type BreakdownCompare = "none" | "previous" | "split";

const PRESETS = {
  // Variable spending only: fixed costs aren't measured against the daily budget.
  deze_periode: {
    range: "period:0",
    group_by: ["category"],
    exclude_categories: FIXED_CATEGORIES,
  },
  boodschappen_per_winkel: {
    range: "period:0",
    group_by: ["store"],
    categories: ["boodschappen"],
  },
  top_winkels: { range: "period:0", group_by: ["shop"], limit: 12 },
  zonder_categorie: {
    range: "months:3",
    group_by: ["shop"],
    categories: ["overig"],
    category_action: true,
  },
  dertien_maanden: {
    range: "months:13",
    group_by: ["month", "category"],
    view: "table",
  },
  laatste_7_dagen: { range: "days:7", group_by: ["day"], view: "bars" },
} satisfies Record<string, Partial<BreakdownConfig>>;

type BreakdownPreset = keyof typeof PRESETS;

export const PRESET_KEYS = Object.keys(PRESETS) as BreakdownPreset[];

export interface BreakdownConfig extends FinanceConfig {
  title?: string;
  /** Fills the query keys below that the config leaves out. */
  preset?: BreakdownPreset;
  /** An object, or a shorthand the editor uses: "period:0", "days:7", "months:13". */
  range?: BankRange | string;
  /** One or two dimensions. */
  group_by?: BankDimension[] | BankDimension;
  kinds?: BankKind[];
  categories?: string[];
  exclude_categories?: string[];
  accounts?: string[];
  search?: string;
  limit?: number;
  view?: BreakdownView;
  compare?: BreakdownCompare;
  /** A "Categorie" button on rows still in `overig`. */
  category_action?: boolean;
}

/** The keys a preset sets; choosing a preset in the editor clears them first. */
export const QUERY_KEYS = [
  "range",
  "group_by",
  "kinds",
  "categories",
  "exclude_categories",
  "accounts",
  "search",
  "limit",
  "view",
  "compare",
  "category_action",
] as const;

/** The config with its preset's defaults under it. */
export function resolveConfig(cfg: BreakdownConfig): BreakdownConfig {
  const preset = cfg.preset && PRESETS[cfg.preset];
  return preset ? { ...preset, ...cfg } : cfg;
}

/**
 * The editor's next config: when the preset changed, the query keys are replaced
 * by the new preset's (title and the rest stay). Otherwise `next` unchanged.
 */
export function applyPreset(
  prev: BreakdownConfig | undefined,
  next: BreakdownConfig,
): BreakdownConfig {
  if (!next.preset || next.preset === prev?.preset || !PRESETS[next.preset])
    return next;
  const out: Record<string, unknown> = { ...next };
  QUERY_KEYS.forEach((k) => delete out[k]);
  return { ...out, ...PRESETS[next.preset] } as BreakdownConfig;
}

export const DIMENSIONS: BankDimension[] = [
  "day",
  "week",
  "month",
  "period",
  "category",
  "shop",
  "store",
  "account",
  "kind",
];

const TIME_DIMS = new Set<BankDimension>(["day", "week", "month", "period"]);

/** Whether a dimension is a date (sorted by key, drawn as columns). */
const isTimeDim = (d: BankDimension): boolean => TIME_DIMS.has(d);

/** The configured dimensions: valid, at most two, default category. */
export function dimsOf(cfg: BreakdownConfig): BankDimension[] {
  const raw = Array.isArray(cfg.group_by) ? cfg.group_by : [cfg.group_by];
  const dims = raw.filter((d): d is BankDimension =>
    DIMENSIONS.includes(d as BankDimension),
  );
  return dims.length ? [...new Set(dims)].slice(0, 2) : ["category"];
}

/** A range object from config: an object, or "period:0" / "days:7" / "months:13". */
export function parseRange(r: BankRange | string | undefined): BankRange {
  if (r && typeof r === "object") return r;
  const m = /^(period|days|months):(-?\d+)$/.exec(String(r ?? ""));
  if (!m) return { period: 0 };
  const n = Number(m[2]);
  if (m[1] === "period") return { period: n };
  return m[1] === "days" ? { days: n } : { months: n };
}

const list = <T>(xs: T[] | undefined): T[] | undefined =>
  xs && xs.length ? xs : undefined;

/** The `bank_query` request for a card config. */
export function buildQuery(cfg: BreakdownConfig): BankQueryRequest {
  const dims = dimsOf(cfg);
  return {
    range: parseRange(cfg.range),
    group_by: dims,
    order: isTimeDim(dims[0]) ? "key" : "total",
    kinds: list(cfg.kinds),
    categories: list(cfg.categories),
    exclude_categories: list(cfg.exclude_categories),
    accounts: list(cfg.accounts),
    search: cfg.search || undefined,
    // With two dimensions the limit applies to the table's rows, not to cells.
    limit: dims.length === 1 && cfg.limit ? cfg.limit : undefined,
  };
}

/** The range just before `range`, of the same length (`today` anchors days/months). */
export function previousRange(range: BankRange, today: string): BankRange {
  if ("period" in range) return { period: range.period - 1 };
  if ("days" in range)
    return {
      start: addDays(today, 1 - 2 * range.days),
      end: addDays(today, -range.days),
    };
  if ("months" in range)
    return {
      start: monthStart(today, 1 - 2 * range.months),
      end: addDays(monthStart(today, 1 - range.months), -1),
    };
  const len = daysBetween(range.start, range.end) + 1;
  return { start: addDays(range.start, -len), end: addDays(range.start, -1) };
}

/** The comparison query: same filters over the previous range, per day. */
export function previousQuery(
  cfg: BreakdownConfig,
  today: string,
): BankQueryRequest {
  const q = buildQuery(cfg);
  return {
    ...q,
    range: previousRange(q.range!, today),
    group_by: ["day"],
    order: "key",
    limit: undefined,
  };
}

export interface Comparison {
  /** current − previous over the same number of days. */
  diff: number;
  /** True when the current range is still running (compared day for day). */
  partial: boolean;
}

/**
 * Current against previous over as many days as the current range has had, so a
 * pay period on day 3 is compared with the first 3 days of the one before.
 */
export function compareTotals(
  cur: BankQueryResult,
  prev: BankQueryResult,
  today: string,
): Comparison {
  const last = today < cur.range.end ? today : cur.range.end;
  const elapsed = daysBetween(cur.range.start, last) + 1;
  const cutoff = addDays(prev.range.start, elapsed);
  const before = prev.rows
    .filter((r) => (r.key.day ?? "") < cutoff)
    .reduce((a, r) => a + r.total, 0);
  return { diff: cur.total - before, partial: today < cur.range.end };
}

/**
 * Each category's share of the spending in the finished periods (the last six
 * before the running one), over just the categories in `keys`.
 */
export function periodShares(
  periods: BankPeriodRow[],
  keys: string[],
): Record<string, number> {
  const done = periods.slice(0, -1).slice(-6);
  const sums: Record<string, number> = {};
  keys.forEach((k) => {
    sums[k] = done.reduce((a, p) => a + Math.max(0, p.categories[k] ?? 0), 0);
  });
  const total = Object.values(sums).reduce((a, x) => a + x, 0);
  const out: Record<string, number> = {};
  keys.forEach((k) => {
    out[k] = total > 0 ? sums[k] / total : 0;
  });
  return out;
}

/** "over" when a row's share of `total` is more than a point above `share`. */
export const splitVerdict = (
  rowTotal: number,
  total: number,
  share: number,
): "over" | "within" =>
  total > 0 && rowTotal / total > share + 0.01 ? "over" : "within";

/** True for a row whose payee has no category yet. */
export function isUncategorised(
  row: BankQueryRow,
  cfg: BreakdownConfig,
): boolean {
  if (row.key.category != null) return row.key.category === "overig";
  const cats = cfg.categories || [];
  return cats.length === 1 && cats[0] === "overig";
}

/** The payee a category rule would match on, if the row has one. */
export const shopOf = (row: BankQueryRow): string | undefined =>
  row.key.shop || row.key.store || undefined;

export interface Pivot {
  colDim: BankDimension;
  rowDim: BankDimension;
  cols: string[];
  rows: string[];
  cells: Map<string, number>;
  rowTotals: Map<string, number>;
  colTotals: Map<string, number>;
}

const cellKey = (row: string, col: string): string => `${row}\u0000${col}`;

/** The cell of `row` × `col`, 0 when empty. */
export const cellOf = (p: Pivot, row: string, col: string): number =>
  p.cells.get(cellKey(row, col)) ?? 0;

/**
 * Two-dimension rows as a table: the date dimension (else the second) as columns
 * in date or total order, the other as rows by total, at most `limit` rows.
 */
export function pivot(
  rows: BankQueryRow[],
  dims: [BankDimension, BankDimension],
  limit?: number,
): Pivot {
  const [a, b] = dims;
  const colDim = isTimeDim(a) && !isTimeDim(b) ? a : b;
  const rowDim = colDim === a ? b : a;
  const cells = new Map<string, number>();
  const rowTotals = new Map<string, number>();
  const colTotals = new Map<string, number>();
  const add = (m: Map<string, number>, k: string, n: number): void => {
    m.set(k, (m.get(k) ?? 0) + n);
  };
  rows.forEach((r) => {
    const row = r.key[rowDim] ?? "";
    const col = r.key[colDim] ?? "";
    add(cells, cellKey(row, col), r.total);
    add(rowTotals, row, r.total);
    add(colTotals, col, r.total);
  });
  const byTotal = (m: Map<string, number>) => (x: string, y: string) =>
    (m.get(y) ?? 0) - (m.get(x) ?? 0);
  const cols = [...colTotals.keys()].sort(
    isTimeDim(colDim) ? (x, y) => x.localeCompare(y) : byTotal(colTotals),
  );
  const sorted = [...rowTotals.keys()].sort(byTotal(rowTotals));
  return {
    colDim,
    rowDim,
    cols,
    rows: limit ? sorted.slice(0, limit) : sorted,
    cells,
    rowTotals,
    colTotals,
  };
}
