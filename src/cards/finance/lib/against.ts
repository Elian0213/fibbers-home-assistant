// How a category compares with its usual amount, in words and with a colour.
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

/** Orange for more than usual, mint for less. */
export function againstTone(against: Against | null): string {
  if (against?.is === "over" || against?.is === "more") return "text-orange";
  return against?.is === "less" ? "text-mint" : "text-muted";
}

/** A bar that is full at usual, or at what it took when that is more; `over` is the part past usual. */
export function againstShares(
  value: number,
  against: Against | null,
): { share: number; over: number } {
  const took = Math.max(0, value);
  if (!took) return { share: 0, over: 0 };
  switch (against?.is) {
    case "over":
    case "more":
      return {
        share: Math.max(0, took - against.amount) / took,
        over: against.amount / took,
      };
    case "left":
      return { share: took / Math.max(took, against.usual), over: 0 };
    case "less":
      return { share: took / (took + against.amount), over: 0 };
    default:
      return { share: 1, over: 0 };
  }
}
