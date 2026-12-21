/*!
 * Fibbers — entry point + card registry for the Home Assistant plugin.
 * Imports every card for its side effects, then the CARDS table defines each
 * custom element and registers it with HA's card picker (window.customCards).
 */
import "./shared/icon"; // registers <fib-icon>
import "./core/editor"; // registers <fibbers-form-editor> for getConfigElement()
import { FibbersAlarm } from "./cards/inputs/alarm";
import { FibbersClimate } from "./cards/climate/climate";
import { FibbersChips } from "./cards/inputs/chips";
import { FibbersDateTime } from "./cards/inputs/datetime";
import { FibbersMaster } from "./cards/inputs/master";
import { FibbersNumber } from "./cards/inputs/number";
import { FibbersScene } from "./cards/inputs/scene";
import { FibbersScheduler } from "./cards/inputs/scheduler";
import { FibbersSelect } from "./cards/inputs/select";
import { FibbersToggle } from "./cards/inputs/toggle";
import { FibbersBack } from "./cards/layout/back";
import { FibbersCollapse } from "./cards/layout/collapse";
import { FibbersGreeting } from "./cards/layout/greeting";
import { FibbersNav } from "./cards/layout/nav";
import { FibbersRoom } from "./cards/layout/room";
import { FibbersSection } from "./cards/layout/section";
import { FibbersSheet } from "./cards/layout/sheet";
import { FibbersLightDetail } from "./cards/lights/light-detail";
import { FibbersLightGroup } from "./cards/lights/light-group";
import { FibbersLightRow } from "./cards/lights/light-row";
import { FibbersMedia } from "./cards/media/media";
import { FibbersAccounts } from "./cards/money/accounts";
import { FibbersAgreements } from "./cards/money/agreements";
import { FibbersBankBreakdown } from "./cards/money/bank-breakdown";
import { FibbersBankPeriods } from "./cards/money/bank-periods";
import { FibbersBudget } from "./cards/money/budget";
import { FibbersDayBudget } from "./cards/money/day-budget";
import { FibbersFixedCosts } from "./cards/money/fixed-costs";
import { FibbersIncome } from "./cards/money/income";
import { FibbersExpense } from "./cards/money/expense";
import { FibbersGroceries } from "./cards/money/groceries";
import { FibbersMoneyHealth } from "./cards/money/money-health";
import { FibbersFinanceOverview } from "./cards/money/overview";
import { FibbersSavingsAccount } from "./cards/money/savings-account";
import { FibbersSavingsForecast } from "./cards/money/savings-forecast";
import { FibbersSavingsGoal } from "./cards/money/savings-goal";
import { FibbersSavingsHistory } from "./cards/money/savings-history";
import { FibbersTransactions } from "./cards/money/transactions";
import { FibbersWeekBudget } from "./cards/money/week-budget";
import { FibbersSavingsTarget } from "./cards/money/savings-target";
import { FibbersRemote } from "./cards/media/remote";
import { FibbersAlert } from "./cards/sensors/alert";
import { FibbersBackup } from "./cards/sensors/backup";
import { FibbersEntities } from "./cards/sensors/entities";
import { FibbersGraph } from "./cards/sensors/graph";
import { FibbersPresence } from "./cards/sensors/presence";
import { FibbersStat } from "./cards/sensors/stat";
import { FibbersSysmon } from "./cards/sensors/sysmon";
import { FibbersWeather } from "./cards/sensors/weather";
import { bar } from "./core/body-layer";
import { injectGlobalCss } from "./core/global-css";
import { FibbersFinance } from "./pages/finance";
import { nav, goBack, previous } from "./core/nav-stack";
import { T } from "./shared/tokens";
import { navigate } from "./shared/util";

const VERSION = __FIBBERS_VERSION__;

/* ================================================================== *
 * REGISTRY — `[tag, class, name, description]` per card. The forEach below
 * defines the elements; a second pass feeds name/description to the card picker.
 * ================================================================== */
type CardEntry = [
  tag: string,
  cls: CustomElementConstructor,
  name: string,
  description: string,
];

const CARDS: CardEntry[] = [
  [
    "fibbers-nav",
    FibbersNav,
    "Fibbers Nav",
    "Bottom navigation bar pinned to the viewport.",
  ],
  [
    "fibbers-back",
    FibbersBack,
    "Fibbers Back",
    "Back control driven by a real navigation stack.",
  ],
  [
    "fibbers-sheet",
    FibbersSheet,
    "Fibbers Sheet",
    "Hash-routed modal bottom sheet.",
  ],
  [
    "fibbers-collapse",
    FibbersCollapse,
    "Fibbers Collapse",
    "A titled card with a summary that opens to show other cards; remembers whether it is open.",
  ],
  [
    "fibbers-section",
    FibbersSection,
    "Fibbers Section",
    "Uppercase mono section label.",
  ],
  [
    "fibbers-room",
    FibbersRoom,
    "Fibbers Room",
    "Room tile that computes its own light state.",
  ],
  [
    "fibbers-light-group",
    FibbersLightGroup,
    "Fibbers Light Group",
    "Master light control — power toggle and one brightness bar for the whole group; hold the bar for the lamps.",
  ],
  [
    "fibbers-light-row",
    FibbersLightRow,
    "Fibbers Light Row",
    "Light row with a brightness slider, for sheets.",
  ],
  [
    "fibbers-light-detail",
    FibbersLightDetail,
    "Fibbers Light Detail",
    "Full single-light control — brightness, colour temperature and colour.",
  ],
  [
    "fibbers-alert",
    FibbersAlert,
    "Fibbers Alert",
    "Attention card driven by real checks.",
  ],
  ["fibbers-chips", FibbersChips, "Fibbers Chips", "A row of action pills."],
  [
    "fibbers-scene",
    FibbersScene,
    "Fibbers Scene",
    "Scene tiles that highlight the active scene.",
  ],
  [
    "fibbers-stat",
    FibbersStat,
    "Fibbers Stat",
    "Single value tile — icon, label, value and unit.",
  ],
  [
    "fibbers-graph",
    FibbersGraph,
    "Fibbers Graph",
    "Single-entity sparkline of recent history.",
  ],
  [
    "fibbers-entities",
    FibbersEntities,
    "Fibbers Entities",
    "Self-maintaining filtered list of entities.",
  ],
  [
    "fibbers-presence",
    FibbersPresence,
    "Fibbers Presence",
    "Who's home — person tiles with a summary.",
  ],
  [
    "fibbers-backup",
    FibbersBackup,
    "Fibbers Backup",
    "Backup status — last run, result and next.",
  ],
  [
    "fibbers-weather",
    FibbersWeather,
    "Fibbers Weather",
    "Current conditions and a short forecast.",
  ],
  [
    "fibbers-media",
    FibbersMedia,
    "Fibbers Media",
    "Media player — now-playing, transport, volume, sources.",
  ],
  [
    "fibbers-sysmon",
    FibbersSysmon,
    "Fibbers Sysmon",
    "Host telemetry tiles with an optional sparkline.",
  ],
  [
    "fibbers-scheduler",
    FibbersScheduler,
    "Fibbers Scheduler",
    "Wake/alarm control driven by HA helpers.",
  ],
  [
    "fibbers-remote",
    FibbersRemote,
    "Fibbers Remote",
    "Universal remote — D-pad and buttons.",
  ],
  [
    "fibbers-climate",
    FibbersClimate,
    "Fibbers Climate",
    "Thermostat — setpoint and hvac modes.",
  ],
  [
    "fibbers-number",
    FibbersNumber,
    "Fibbers Number",
    "Slider / stepper for input_number and number.",
  ],
  [
    "fibbers-select",
    FibbersSelect,
    "Fibbers Select",
    "Option picker (chips or dropdown) for input_select and select.",
  ],
  [
    "fibbers-toggle",
    FibbersToggle,
    "Fibbers Toggle",
    "Switch row for input_boolean, switch and automation.",
  ],
  [
    "fibbers-master",
    FibbersMaster,
    "Fibbers Master",
    "Full-width master switch — lights, media and the lot, with hold-to-confirm and undo.",
  ],
  [
    "fibbers-datetime",
    FibbersDateTime,
    "Fibbers Datetime",
    "Time / date row for input_datetime.",
  ],
  [
    "fibbers-alarm",
    FibbersAlarm,
    "Fibbers Alarm",
    "Wake-up alarm on one tile — time, days, light + radio — with a settings sheet.",
  ],
  [
    "fibbers-greeting",
    FibbersGreeting,
    "Fibbers Greeting",
    "Time-of-day header with a lights / presence / sensor subline.",
  ],
  [
    "fibbers-finance",
    FibbersFinance,
    "Fibbers Finance",
    "The whole finance page in one card: overview, savings goal, forecast, budget, groceries, savings account, agreements.",
  ],
  [
    "fibbers-finance-overview",
    FibbersFinanceOverview,
    "Fibbers Finance Overview",
    "Income, spent, left over and savings, with the plan switch that re-budgets the page.",
  ],
  [
    "fibbers-savings-goal",
    FibbersSavingsGoal,
    "Fibbers Savings Goal",
    "A savings goal with two milestones, what can still go in today, and when each is reached.",
  ],
  [
    "fibbers-savings-forecast",
    FibbersSavingsForecast,
    "Fibbers Savings Forecast",
    "Savings to August next year under every plan, with the goals and one line of interpretation.",
  ],
  [
    "fibbers-budget",
    FibbersBudget,
    "Fibbers Budget",
    "A bar per category against its budget and pace, today's room to spend and the last seven days.",
  ],
  [
    "fibbers-groceries",
    FibbersGroceries,
    "Fibbers Groceries",
    "Groceries per month against the schedule, or per week with the one-shop agreement and a streak.",
  ],
  [
    "fibbers-savings-account",
    FibbersSavingsAccount,
    "Fibbers Savings Account",
    "Days without a withdrawal, money in and out per month.",
  ],
  [
    "fibbers-agreements",
    FibbersAgreements,
    "Fibbers Agreements",
    "Money agreements with their status: caps, counters, a 48-hour waiting list, rules and tasks.",
  ],
  [
    "fibbers-expense",
    FibbersExpense,
    "Fibbers Expense",
    "Log an expense by hand: keypad, category, save — with undo.",
  ],
  [
    "fibbers-day-budget",
    FibbersDayBudget,
    "Fibbers Day Budget",
    "What is left to spend today, tomorrow and the week from tomorrow, with the coming and the last week per day (needs fibbers-bridge 0.11).",
  ],
  [
    "fibbers-income",
    FibbersIncome,
    "Fibbers Income",
    "The incomes of this pay period: what came in, what is still expected and what is late, with the amounts and dates; compact shows only the summary (needs fibbers-bridge 0.11).",
  ],
  [
    "fibbers-fixed-costs",
    FibbersFixedCosts,
    "Fibbers Fixed Costs",
    "The fixed costs of this pay period: paid of the total, tabs for still to pay, paid and all, and each cost with whose it is and when it is expected (needs fibbers-bridge 0.11).",
  ],
  [
    "fibbers-week-budget",
    FibbersWeekBudget,
    "Fibbers Week Budget",
    "The week from tomorrow: its total, seven day columns with the tight days in amber, the bridge's explanation and last week's spend, optionally with a this week / last week toggle (needs fibbers-bridge 0.11).",
  ],
  [
    "fibbers-money-health",
    FibbersMoneyHealth,
    "Fibbers Money Health",
    "How the household is doing: a verdict, the signals behind it and numbered advice (needs fibbers-bridge 0.11).",
  ],
  [
    "fibbers-savings-target",
    FibbersSavingsTarget,
    "Fibbers Savings Target",
    "The savings goal from Fibbers Bridge: needed per payday, where the current pace ends, what-if daily budgets and a needed-vs-pace chart; or, compact, a tile with the pace and what is short; or, explain, how that pace and shortfall add up.",
  ],
  [
    "fibbers-savings-history",
    FibbersSavingsHistory,
    "Fibbers Savings History",
    "The savings account per month: net, or money in and out, as bars (needs fibbers-bridge 0.11).",
  ],
  [
    "fibbers-bank-breakdown",
    FibbersBankBreakdown,
    "Fibbers Bank Breakdown",
    "Bank spending by period, category, shop or day as a list, bars or table, with presets, a comparison and quick categorising (needs fibbers-bridge).",
  ],
  [
    "fibbers-bank-periods",
    FibbersBankPeriods,
    "Fibbers Bank Periods",
    "Income, fixed, variable, per day and saved for each salary period, as a table (needs fibbers-bridge).",
  ],
  [
    "fibbers-transactions",
    FibbersTransactions,
    "Fibbers Transactions",
    "Recent transactions per bank account as a sortable table or a list per day, with filters for expenses, income and transfers and a search (needs a fibbers-bridge with recent_transactions).",
  ],
  [
    "fibbers-accounts",
    FibbersAccounts,
    "Fibbers Accounts",
    "Balances per bank, the savings-goal account and the latest transactions per day (needs fibbers-bridge).",
  ],
];

CARDS.forEach(([tag, cls]) => {
  if (!customElements.get(tag)) customElements.define(tag, cls);
});

const DOCS_URL = "https://elian0213.github.io/fibbers-home-assistant/";
window.customCards ??= [];
const registry = window.customCards;
CARDS.forEach(([tag, , name, description]) => {
  if (!registry.some((c) => c.type === tag)) {
    registry.push({
      type: tag,
      name,
      description,
      preview: true, // live thumbnail in the card picker (getStubConfig)
      documentationURL: DOCS_URL,
    });
  }
});

/* exposed for the test harnesses and console debugging */
window.FIBBERS = {
  VERSION,
  nav,
  goBack,
  previous,
  navigate,
  tokens: T,
  injectGlobalCss,
  bar,
};

console.info(
  `%c FIBBERS %c v${VERSION} `,
  "color:#111516;background:#74B98A;font-weight:600;border-radius:3px 0 0 3px;padding:2px 4px",
  "color:#74B98A;background:#1D2426;border-radius:0 3px 3px 0;padding:2px 4px",
);
