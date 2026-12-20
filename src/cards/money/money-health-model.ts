/* ================================================================== *
 * money-health-model — reads `sensor.household_money_health` for
 * fibbers-money-health: the verdict (the sensor's state), the signals with
 * their level, and the advice in the bridge's order of impact.
 * ================================================================== */
import type { BudgetStatus } from "./period";
import { messages, type SensorMessage } from "./sensor-text";

export type Verdict = "good" | "almost" | "attention";

export type SignalLevel = "ok" | "warn" | "bad";

export interface Signal extends SensorMessage {
  level: SignalLevel;
}

export interface MoneyHealth {
  /** null for a state the card doesn't know. */
  verdict: Verdict | null;
  signals: Signal[];
  advice: SensorMessage[];
}

const VERDICTS: Verdict[] = ["good", "almost", "attention"];

const LEVELS: SignalLevel[] = ["ok", "warn", "bad"];

/** The tone a verdict shares with the budget status chips: green, amber, red. */
export const VERDICT_TONE: Record<Verdict, BudgetStatus> = {
  good: "on_track",
  almost: "tight",
  attention: "over",
};

/** The model of one sensor state; an unknown signal level counts as a warning. */
export function readHealth(
  state: string,
  attrs: Record<string, unknown>,
): MoneyHealth {
  const signals = messages(attrs.signals).map((m) => {
    const level = (m as { level?: unknown }).level as SignalLevel;
    return { ...m, level: LEVELS.includes(level) ? level : "warn" };
  });
  return {
    verdict: VERDICTS.includes(state as Verdict) ? (state as Verdict) : null,
    signals,
    advice: messages(attrs.advice),
  };
}
