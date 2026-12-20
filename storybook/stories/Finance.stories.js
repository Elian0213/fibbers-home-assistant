import { story } from "../src/story.js";
import { HASS_FINANCE_BRIDGE, HASS_FINANCE_MOMENTS } from "../src/hass.js";

export default {
  title: "Cards/Finance",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The finance cards. Every figure comes from the helpers and sensors in packages/finance.yaml; the demo uses made-up round numbers.",
      },
    },
  },
};

// The demo goal: a rocket to the moon, with two milestones on the way.
const GOAL = {
  goal_name: "Raket naar de maan",
  goal_1_name: "Lancering",
  goal_2_name: "Baan om de aarde",
  goal_3_name: "Maanlanding",
};

const AGREEMENTS = {
  uitjes: "Hooguit één pretpark per kwartaal.",
  boodschappen: "Eén weekboodschap; tussendoor alleen brood.",
};

/** Income, spent, left over (with its share of income) and savings; the plan
 * switch underneath re-budgets every finance card on the page. */
export const Overview = story({ type: "custom:fibbers-finance-overview" });

/** A savings goal with two milestones: the bar towards the final goal, a marker at
 * the first milestone, the hatched sliver for what can still go in today, and the
 * month each milestone is reached on the current plan. Names and icon come from
 * the config. */
export const SavingsGoal = story({
  type: "custom:fibbers-savings-goal",
  icon: "solar:rocket-bold-duotone",
  ...GOAL,
});

/** The compact dashboard tile: a ring and "+ € x vandaag". */
export const SavingsGoalTile = story({
  type: "custom:fibbers-savings-goal",
  variant: "tile",
  ...GOAL,
});

/** Payday and extra income both waiting for an answer. */
export const SavingsGoalMoments = story(
  {
    type: "custom:fibbers-savings-goal",
    icon: "solar:rocket-bold-duotone",
    ...GOAL,
  },
  { hass: HASS_FINANCE_MOMENTS },
);

/** Savings to August next year under every plan; the selected one bold. */
export const Forecast = story({
  type: "custom:fibbers-savings-forecast",
  ...GOAL,
});

/** A bar per category against its budget and pace (amber above pace, red over
 * budget), fixed costs on one line, today's room to spend and the last seven
 * days. Tap a category for its shops and agreement. */
export const Budget = story({
  type: "custom:fibbers-budget",
  agreements: AGREEMENTS,
});

/** Groceries this period against a straight schedule line. */
export const Groceries = story({ type: "custom:fibbers-groceries" });

/** The week view: the rolling weekly budget, the one-shop agreement (the second
 * visit turns amber) and the streak of weeks under budget. */
export const GroceriesWeek = story({
  type: "custom:fibbers-groceries",
  view: "week",
  streak_entity: "sensor.boodschappen_reeks",
});

/** Days without a withdrawal, money in and out per month. */
export const SavingsAccount = story({ type: "custom:fibbers-savings-account" });

/** One row per agreement type: a cap, a counter at its maximum, a counter
 * over it, the 48-hour waiting list, a rule and an open task. */
export const Agreements = story({
  type: "custom:fibbers-agreements",
  rows: [
    { type: "cap", name: "Uitjes", category: "uitjes" },
    {
      type: "counter",
      name: "Karaoke-avond, 1× per maand",
      entity: "counter.karaoke_avonden",
      max: 1,
    },
    {
      type: "counter",
      name: "Donuts, 2 per week",
      entity: "counter.donuts",
      max: 2,
    },
    {
      type: "waitlist",
      name: "Online aankopen wachten 48 uur",
      entity: "input_text.wachtlijst",
      hours: 48,
    },
    {
      type: "rule",
      name: "Geen nieuwe kamerplanten",
      category: "eenmalig",
    },
    {
      type: "task",
      name: "Oude racefiets verkopen",
      entity: "input_boolean.racefiets_verkocht",
    },
  ],
});

/** The expense button; it opens the keypad sheet. */
export const Expense = story({ type: "custom:fibbers-expense" });

/** The keypad sheet on its own. */
export const ExpenseSheet = story({ type: "custom:fibbers-expense-sheet" });

// ---- fibbers-bridge bank API ----------------------------------------------------
// Made-up bank: pay period 18 Dec – 25 Jan, goal €20.000 on 25 May.
const bank = (config) => story(config, { hass: HASS_FINANCE_BRIDGE });

/** Left to spend today and this week, the next payday, and this week per day
 * against the daily budget. */
export const Wallet = bank({
  type: "custom:fibbers-wallet",
  accounts_path: "#rekeningen",
});

/** Without fibbers-bridge a bank card says so instead of loading forever. */
export const WalletWithoutBridge = story({ type: "custom:fibbers-wallet" });

/** Balance against the goal, needed per payday, where the current pace ends, and
 * what-if daily amounts; the chart shows from 560px. */
export const SavingsTarget = bank({ type: "custom:fibbers-savings-target" });

/** Only the numbers, for a narrow column. */
export const SavingsTargetCompact = bank({
  type: "custom:fibbers-savings-target",
  variant: "compact",
});

/** This pay period per category, against each category's usual share. */
export const BreakdownThisPeriod = bank({
  type: "custom:fibbers-bank-breakdown",
  preset: "deze_periode",
  compare: "split",
});

/** Groceries per store in the previous pay period. */
export const BreakdownGroceries = bank({
  type: "custom:fibbers-bank-breakdown",
  preset: "boodschappen_per_winkel",
  range: { period: -1 },
});

/** Payees without a category, each with a "Categorie" button. */
export const BreakdownUncategorised = bank({
  type: "custom:fibbers-bank-breakdown",
  preset: "zonder_categorie",
});

/** The last 13 months per category, as a table. */
export const BreakdownThirteenMonths = bank({
  type: "custom:fibbers-bank-breakdown",
  preset: "dertien_maanden",
});

/** The last seven days as bars. */
export const BreakdownLastWeek = bank({
  type: "custom:fibbers-bank-breakdown",
  preset: "laatste_7_dagen",
});

/** Salary-to-salary periods: income, fixed, variable, per day and saved. */
export const Periods = bank({ type: "custom:fibbers-bank-periods" });

/** Balances, the savings account of the goal, and the latest transactions. */
export const Accounts = bank({ type: "custom:fibbers-accounts", limit: 12 });
