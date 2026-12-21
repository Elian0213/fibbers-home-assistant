/* ================================================================== *
 * grid — a finance card's size on Home Assistant's sections grid and the
 * config checks every finance card shares. Pure, so the card base stays
 * thin and these are tested on their own.
 * ================================================================== */

/**
 * The card's size on the 12-column sections grid. `rows` is the height it
 * usually takes: what its loading and empty states hold and what
 * getCardSize() reports. On the grid every finance card grows with its
 * content, so a long list is never cut off.
 */
export interface GridSize {
  columns: number;
  rows?: number;
  min_columns?: number;
}

/** What getGridOptions() returns. */
export type GridOptions = Omit<GridSize, "rows"> & { rows: "auto" };

// Home Assistant's sections grid row is 56 px plus an 8 px gap.
const ROW_PX = 64;

// The card surface's padding and border, top and bottom.
const SHELL_PX = 32;

/** What getGridOptions() returns: the card's width, its height its content's. */
export const gridOptions = ({
  rows: _rows,
  ...grid
}: GridSize): GridOptions => ({
  ...grid,
  rows: "auto",
});

/** The min-height of a card's states, so it keeps its size while loading. */
export const stateHeight = (grid: GridSize): number =>
  (grid.rows ?? 2) * ROW_PX - SHELL_PX;

/** Why `entity` can't be the card's sensor, or null when it can. */
export function sensorProblem(entity: unknown): string | null {
  if (entity == null) return null;
  return typeof entity === "string" && /^sensor\.\w+$/.test(entity)
    ? null
    : "entity must be a sensor";
}

/** Why `value` isn't one of `options`, or null when it is (or is unset). */
export function choiceProblem(
  key: string,
  value: unknown,
  options: readonly string[],
): string | null {
  if (value == null || options.includes(value as string)) return null;
  return `${key} must be one of ${options.join(", ")}`;
}
