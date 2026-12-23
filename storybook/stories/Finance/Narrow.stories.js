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
export const NextSteps = narrow("next-steps", "?");
export const SavingsCircle = narrow("savings-circle", "€");
export const MoveNext = narrow("move-next", "€");
export const DayPace = narrow("day-pace", "€");
export const PlanLinks = narrow("plan-links", "Fixed costs");
export const Bills = narrow("bills", "€");
export const Income = narrow("income", "€");
export const TransferPlan = narrow("transfer-plan", "€");
export const PeriodMath = narrow("period-math", "€");
export const WhatIf = narrow("what-if", "€");
export const MonthStrip = narrow("month-strip", "Feb");
export const MonthSummary = narrow("month-summary", "€");
export const Standouts = narrow("standouts", "€");
export const CategoryList = narrow("category-list", "€");
export const Accounts = narrow("accounts", "Savings", { accounts: ACCOUNTS });
export const Transactions = narrow("transactions", "€", { accounts: ACCOUNTS });
export const Questions = narrow("questions", "€");
export const BankStatus = narrow("bank-status", "Bank updates");
