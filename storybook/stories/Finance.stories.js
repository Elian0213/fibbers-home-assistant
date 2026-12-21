import { story } from "../src/story.js";
import {
  HASS_FINANCE_BRIDGE,
  HASS_FINANCE_MOMENTS,
  HASS_HOUSEHOLD_CALM,
  HASS_HOUSEHOLD_TIGHT,
} from "../src/hass.js";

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

/** Without fibbers-bridge a bank card says so instead of loading forever. */
export const PeriodsWithoutBridge = story({
  type: "custom:fibbers-bank-periods",
});

/** Balance against the goal, needed per payday, where the current pace ends, and
 * what-if daily amounts; the chart shows from 560px. */
export const SavingsTarget = bank({ type: "custom:fibbers-savings-target" });

/** The dashboard tile, from sensor.household_savings: balance, goal and date, a
 * bar, and where the current pace ends, amber with what is short. A tap opens
 * the savings view (`tap_action`). */
export const SavingsTargetCompact = bank({
  type: "custom:fibbers-savings-target",
  variant: "compact",
  tap_action: { action: "navigate", navigation_path: "#savings" },
});

/** On track: the pace line stays muted. */
export const SavingsTargetCompactOnTrack = story(
  { type: "custom:fibbers-savings-target", variant: "compact" },
  { hass: HASS_HOUSEHOLD_CALM },
);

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

// ---- fibbers-bridge 0.11: the household sensors ---------------------------------

/** What is left today, over budget here (the amber line), tomorrow and the week
 * from tomorrow. "View per day" opens the coming week or the last one. */
export const DayBudget = bank({ type: "custom:fibbers-day-budget" });

/** Under budget today: no amber line. */
export const DayBudgetCalm = story(
  { type: "custom:fibbers-day-budget" },
  { hass: HASS_HOUSEHOLD_CALM },
);

/** A wide card: the three figures in a row and the days as seven columns. */
export const DayBudgetWide = story(
  { type: "custom:fibbers-day-budget" },
  { hass: HASS_FINANCE_BRIDGE, parameters: { frameWidth: "760px" } },
);

/** Without Fibbers Bridge 0.11 the card names the sensor it needs. */
export const DayBudgetMissing = story({ type: "custom:fibbers-day-budget" });

/** "Almost good": the signals behind the verdict and what could be better. */
export const MoneyHealth = bank({ type: "custom:fibbers-money-health" });

/** "Good": every signal fine, no advice. */
export const MoneyHealthGood = story(
  { type: "custom:fibbers-money-health" },
  { hass: HASS_HOUSEHOLD_CALM },
);

/** The savings account per month: net, or in and out. */
export const SavingsHistory = bank({ type: "custom:fibbers-savings-history" });

/** Value labels on the bars, a tooltip per month and the pinned month below. */
export const SavingsHistoryNarrow = story(
  { type: "custom:fibbers-savings-history" },
  { hass: HASS_FINANCE_BRIDGE, parameters: { frameWidth: "340px" } },
);

/** How the projection adds up: saved + paydays × average = expected, and what is short. */
export const SavingsTargetExplain = bank({
  type: "custom:fibbers-savings-target",
  variant: "explain",
});

/** The week from tomorrow: its total, seven columns and the explanation. */
export const WeekBudget = bank({ type: "custom:fibbers-week-budget" });

/** With the this week / last week toggle. */
export const WeekBudgetTabs = bank({
  type: "custom:fibbers-week-budget",
  tabs: true,
});

const TX_ACCOUNTS = [
  { name: "Joint", entity: "sensor.example_joint_account" },
  { name: "Person A", entity: "sensor.example_person_a_account" },
  { name: "Person B", entity: "sensor.example_person_b_account" },
];

/** Recent transactions per account as a sortable table; "Show older" pages back. */
export const Transactions = story(
  { type: "custom:fibbers-transactions", accounts: TX_ACCOUNTS, limit: 30 },
  { hass: HASS_FINANCE_BRIDGE, parameters: { frameWidth: "760px" } },
);

/** The same as a list per day, each day with what was spent. */
export const TransactionsList = bank({
  type: "custom:fibbers-transactions",
  accounts: TX_ACCOUNTS,
  default_view: "list",
});

/** Without accounts the card says what to add. */
export const TransactionsNoAccounts = bank({
  type: "custom:fibbers-transactions",
});

/** The incomes of this period: one in, one expected in a few days, one late. */
export const Income = bank({ type: "custom:fibbers-income" });

/** Only the summary line. */
export const IncomeCompact = bank({
  type: "custom:fibbers-income",
  compact: true,
});

/** The fixed costs still to pay, by expected day; the tabs show paid and all. */
export const FixedCosts = bank({ type: "custom:fibbers-fixed-costs" });

/** Opening on all of them. */
export const FixedCostsAll = bank({
  type: "custom:fibbers-fixed-costs",
  filter: "all",
});

/** The money tiles and, with nothing to spend today, the essentials notice. */
export const DayBudgetMoneyTiles = story(
  {
    type: "custom:fibbers-day-budget",
    money_tiles: true,
    accounts: [
      "sensor.example_joint_account",
      "sensor.example_person_a_account",
      "sensor.example_person_b_account",
    ],
  },
  { hass: HASS_HOUSEHOLD_TIGHT },
);
