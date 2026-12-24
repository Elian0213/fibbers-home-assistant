/* ================================================================== *
 * against — how a category compares with its usual amount, in words and
 * with a colour.
 * ================================================================== */
import { t } from "@shared/i18n";

import { date, euros } from "./format";
import type { Against } from "./pay-periods";

/** "€57 left of €428", "€45 more" or "as usual"; empty without a usual amount. */
export function againstText(hl: unknown, against: Against | null): string {
  if (!against) return "";
  if (against.is === "usual") return t(hl, "money.diff.short_usual");
  const amount = euros(hl, against.amount);
  if (against.is === "left")
    return t(hl, "money.trend.left", {
      amount,
      usual: euros(hl, against.usual),
    });
  if (against.is === "due")
    return t(hl, "money.spend.saving", {
      amount,
      date: date(hl, against.date),
    });
  return t(hl, `money.trend.${against.is}`, { amount });
}

/** Red for more than usual, green for less. */
export function againstTone(against: Against | null): string {
  if (against?.is === "over" || against?.is === "more") return "text-red";
  return against?.is === "less" ? "text-accent" : "text-ink2";
}
