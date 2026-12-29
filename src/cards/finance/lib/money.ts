/* An amount on the screen: its sign, its color and its decimals, the same in every card and window. */
import { html, type TemplateResult } from "lit";

import { euros, exactEuros, signedEuros } from "./format";

/**
 * What the money did: came `in` (mint, a plus), went `out` (white, a minus), `moved` between your own
 * accounts (gray, no sign) or was `saved` (white, no sign). `over` is more than planned.
 */
export type MoneyKind = "in" | "out" | "moved" | "saved" | "over";

const TONES: Record<MoneyKind, string> = {
  in: "text-mint",
  out: "text-ink",
  moved: "text-muted",
  saved: "text-ink",
  over: "text-orange",
};

/** The amount in words. It doesn't matter whether `amount` has a sign already. */
export function moneyText(
  hl: unknown,
  amount: number,
  kind: MoneyKind,
  cents = false,
): string {
  const size = Math.abs(amount);
  if (kind === "in") return signedEuros(hl, size, cents);
  if (kind === "out") return signedEuros(hl, -size, cents);
  return cents ? exactEuros(hl, size) : euros(hl, size);
}

/** The amount of a row. */
export const money = (
  hl: unknown,
  amount: number,
  kind: MoneyKind,
  { cents = true }: { cents?: boolean } = {},
): TemplateResult =>
  html`<b
    class="flex-none whitespace-nowrap text-body font-semibold tabular-nums ${TONES[kind]}"
    >${moneyText(hl, amount, kind, cents)}</b
  >`;
