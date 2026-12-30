/* What a number that can be set may be, and how it reads. */
import { fmtNum, snapToStep } from "@shared/util";
import type { Range } from "@/foundation/slider";
import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

export const NUMBERS = ["input_number", "number"];

export const isClimate = (id: string): boolean => id.startsWith("climate.");

/** From where to where it goes. */
export function boundsOf(st?: HassEntity, own?: number): Range {
  const a = st?.attributes ?? {};
  const climate = !!st && isClimate(st.entity_id);
  const wanted = Number(
    own ?? (climate ? (a.target_temp_step ?? 0.5) : a.step),
  );
  const step = wanted > 0 ? wanted : 1;
  let min = Number((climate ? (a.min_temp ?? 5) : a.min) ?? 0);
  // In Fahrenheit the lowest is 44.6, and nobody sets 68.6.
  if (climate) min = Math.ceil(min / step) * step;
  const max = Number((climate ? (a.max_temp ?? 35) : a.max) ?? 100);
  return { min, max: max > min ? max : min + 1, step };
}

/** One step up or down. */
export const next = (
  value: number,
  way: 1 | -1,
  { min, max, step }: Range,
): number => snapToStep(value + way * step, min, max, step);

/** How many decimals a step has. */
export const decimalsOf = (step: number): number =>
  String(step).split(".")[1]?.length ?? 0;

/** The number with its unit, e.g. `20 min`, `45%` or `20.4°`. */
export function withUnit(
  hl: unknown,
  n: number,
  unit = "",
  decimals?: number,
): string {
  const number = fmtNum(hl as HomeAssistant, n, decimals);
  if (unit.startsWith("°")) return `${number}°`;
  if (unit === "%") return `${number}%`;
  return unit ? `${number} ${unit}` : number;
}
