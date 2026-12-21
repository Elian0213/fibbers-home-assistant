/* ================================================================== *
 * sensor-attrs — small readers for the attributes of fibbers-bridge's
 * sensors. Attributes are untyped JSON, so each model reads them through
 * these: a wrong type becomes null, "", the fallback or an empty list
 * instead of an exception.
 * ================================================================== */

/** A JSON object as the sensor sends it. */
export type Obj = Record<string, unknown>;

/** `v` when it is a plain object, else null. */
export const obj = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;

/** `v` when it is a string, else "". */
export const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** `v` as a finite number, else `fallback` (null, "" and NaN count as missing). */
export const numOr = <T>(v: unknown, fallback: T): number | T => {
  const n = v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Whether `v` starts with a "YYYY-MM-DD" day. */
export const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);

/** Rounded to the cent. */
export const cents = (n: number): number => Math.round(n * 100) / 100;

/** The items of an array attribute read by `read`; malformed ones are dropped. */
export const list = <T>(
  v: unknown,
  read: (x: unknown, i: number) => T | null,
): T[] =>
  Array.isArray(v)
    ? v.map((x, i) => read(x, i)).filter((x): x is T => x != null)
    : [];
