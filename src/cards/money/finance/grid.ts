/* ================================================================== *
 * grid — a finance card's size on Home Assistant's sections grid and the
 * config checks every finance card shares. Pure, so the card base stays
 * thin and these are tested on their own.
 * ================================================================== */

/**
 * A finance card's height in sections-grid rows: what its loading and empty
 * states hold and what getCardSize() reports. On the grid every finance
 * card grows with its content, so a long list is never cut off.
 */
export interface GridSize {
  rows?: number;
}

/**
 * What getGridOptions() returns. A finance card fills its section: a
 * section is as narrow as a third of the screen, and a card sharing it
 * would be too narrow to read. The page's layout is its sections, which
 * Home Assistant stacks on a phone and puts side by side on a wide screen.
 */
export const GRID_OPTIONS = { columns: "full", rows: "auto" } as const;

// Home Assistant's sections grid row is 56 px plus an 8 px gap.
const ROW_PX = 64;

// The card surface's padding and border, top and bottom.
const SHELL_PX = 32;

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
