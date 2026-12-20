/* ================================================================== *
 * sensor-text — turns the `{key, params}` pairs of fibbers-bridge's
 * household sensors into sentences. The bridge can't translate free text
 * with amounts in it, so it sends a key and raw params; the key picks a
 * string from src/translations, money params go through the money
 * formatter and dates through the locale. An unknown key shows as itself,
 * so a newer bridge never leaves a blank row.
 * ================================================================== */
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import { shortDate } from "./bank-format";
import { fmtEuro } from "./model";

type Hl = HomeAssistant | undefined;

/** The params of one sensor message, as the bridge sends them. */
export type SensorParams = Record<string, unknown>;

/** One `{key, params}` message from a household sensor. */
export interface SensorMessage {
  key: string;
  params?: SensorParams;
}

// Param names that hold euros, and those that hold an ISO date.
const MONEY = new Set(["amount", "per_day", "shortfall", "spent", "budget"]);
const DATES = new Set(["date"]);

/**
 * The params ready for `t()`: euros and dates formatted for the reader, and a
 * `count` (from `count` or `days`) so a `_one` string is picked for one.
 * @param hl — hass
 */
export function formatParams(hl: Hl, params: SensorParams = {}): SensorParams {
  const out: SensorParams = { ...params };
  Object.entries(params).forEach(([k, v]) => {
    if (MONEY.has(k) && Number.isFinite(Number(v)))
      out[k] = fmtEuro(hl, Number(v));
    else if (
      DATES.has(k) &&
      typeof v === "string" &&
      /^\d{4}-\d{2}-\d{2}/.test(v)
    )
      out[k] = shortDate(hl, v);
  });
  out.count = params.count ?? params.days;
  return out;
}

/**
 * The sentence for `key` under the translation `prefix`, or the key itself
 * when there is no such string.
 * @param hl — hass
 * @param prefix — e.g. "money.health.signal"
 */
export function sensorText(
  hl: Hl,
  prefix: string,
  key: string,
  params?: SensorParams,
): string {
  const path = `${prefix}.${key}`;
  const text = t(hl, path, formatParams(hl, params));
  return text === path ? key : text;
}

/** The `{key, params}` messages in an attribute; anything malformed is dropped. */
export const messages = (raw: unknown): SensorMessage[] =>
  Array.isArray(raw)
    ? raw.filter(
        (m): m is SensorMessage =>
          !!m && typeof m === "object" && typeof m.key === "string",
      )
    : [];
