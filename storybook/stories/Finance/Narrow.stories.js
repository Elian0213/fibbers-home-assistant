import { ACCOUNTS, householdHass } from "../../src/household.js";
import { fits } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/On a Phone",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Every finance card in a 320 px column, the narrowest section Home Assistant draws: nothing may reach past it. Invented household.",
      },
    },
  },
};

const narrow = (type, text, extra = {}) =>
  story(
    { type: `custom:fibbers-${type}`, ...extra },
    { hass: householdHass(), width: 320, play: fits(text) },
  );

export const Today = narrow("today", "€");
export const Week = narrow("week", "€");
export const Insights = narrow("insights", "€");
export const GoalCompact = narrow("goal", "€", { variant: "compact" });
export const GoalFull = narrow("goal", "€", { variant: "full" });
export const MoneyFlow = narrow("money-flow", "€");
export const SavingsCircle = narrow("savings-circle", "€");
export const MoveNext = narrow("move-next", "€");
export const DayPace = narrow("day-pace", "€");
export const FinanceWindows = narrow("list", "Fixed costs", {
  rows: [{ window: "savings" }, { window: "bills" }, { window: "coming_in" }],
});
export const Accounts = narrow("accounts", "Savings", { accounts: ACCOUNTS });
export const Questions = narrow("questions", "€");
export const BankStatus = narrow("bank-status", "Bank updates");
