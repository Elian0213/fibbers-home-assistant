/* The one short fact beside the title of a finance page. */
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import { daysBetween } from "../bank-format";
import { bankSensors } from "./bank-sensors";
import { readDayBudget } from "./day-budget";
import { ago, longDay } from "./format";
import { readSavings } from "./savings";

export const FINANCE_PAGES = ["today", "plan", "past", "accounts"] as const;
export type FinancePage = (typeof FINANCE_PAGES)[number];

const DAY_BUDGET = "sensor.household_day_budget";
const SAVINGS = "sensor.household_savings";

/** The sensors behind it. */
export const pageEntities = (hass: HomeAssistant | undefined): string[] => [
  DAY_BUDGET,
  SAVINGS,
  ...bankSensors(hass, "last_sync"),
];

/** Today's date, the days to the goal, or when a bank was last read; "" when it isn't known. */
export function pageFact(
  hass: HomeAssistant | undefined,
  page: FinancePage,
): string {
  // The bridge's own day, so the page agrees with its cards.
  const budget = hass?.states[DAY_BUDGET];
  const today = budget && readDayBudget(budget.attributes)?.today.date;
  if (page === "today") return today ? longDay(hass, today) : "";
  if (page === "plan") {
    const st = hass?.states[SAVINGS];
    const goal = st && readSavings(st.state, st.attributes)?.goal;
    return today && goal
      ? t(hass, "money.page.plan", { count: daysBetween(today, goal.date) })
      : "";
  }
  if (page === "past") return "";
  const [last] = bankSensors(hass, "last_sync")
    .map((id) => hass?.states[id]?.state ?? "")
    .filter((s) => Number.isFinite(Date.parse(s)))
    .sort((a, b) => Date.parse(b) - Date.parse(a));
  return last ? t(hass, "money.page.accounts", { ago: ago(hass, last) }) : "";
}
