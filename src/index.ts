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
import { FibbersBankPeriods } from "./cards/money/bank-periods";
import { FibbersBudget } from "./cards/money/budget";
import { FibbersExpense } from "./cards/money/expense";
import { FibbersGroceries } from "./cards/money/groceries";
import { FibbersFinanceOverview } from "./cards/money/overview";
import { FibbersSavingsAccount } from "./cards/money/savings-account";
import { FibbersSavingsForecast } from "./cards/money/savings-forecast";
import { FibbersSavingsGoal } from "./cards/money/savings-goal";
import { FibbersBankStatus } from "./cards/money/bank-status";
import { FibbersBills } from "./cards/money/bills";
import { FibbersCategoryList } from "./cards/money/category-list";
import { FibbersGoal } from "./cards/money/goal";
import { FibbersIncome } from "./cards/money/income";
import { FibbersMoneyFlow } from "./cards/money/money-flow";
import { FibbersMonthStrip } from "./cards/money/month-strip";
import { FibbersMonthSummary } from "./cards/money/month-summary";
import { FibbersNextSteps } from "./cards/money/next-steps";
import { FibbersPeriodMath } from "./cards/money/period-math";
import { FibbersQuestions } from "./cards/money/questions";
import { FibbersStandouts } from "./cards/money/standouts";
import { FibbersToday } from "./cards/money/today";
import { FibbersTransactions } from "./cards/money/transactions";
import { FibbersTransferPlan } from "./cards/money/transfer-plan";
import { FibbersWhatIf } from "./cards/money/what-if";
import "./cards/money/dialogs/bills";
import "./cards/money/dialogs/category";
import "./cards/money/dialogs/change-category";
import "./cards/money/dialogs/day";
import "./cards/money/dialogs/income";
import "./cards/money/dialogs/savings";
import "./cards/money/dialogs/month-table";
import "./cards/money/dialogs/payments";
import "./cards/money/dialogs/why";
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
    "fibbers-bank-periods",
    FibbersBankPeriods,
    "Fibbers Bank Periods",
    "Income, fixed, variable, per day and saved for each salary period, as a table (needs fibbers-bridge).",
  ],
  [
    "fibbers-accounts",
    FibbersAccounts,
    "Fibbers Accounts",
    "What is on each account? A tile per bank account with its balance, then the savings; a tile opens its payments (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-today",
    FibbersToday,
    "Fibbers Today",
    "What can we spend today and this week? What is left today in one sentence, why, and the next seven days (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-goal",
    FibbersGoal,
    "Fibbers Goal",
    "Are we on track for the goal? What is saved, by when, and whether the current pace gets there (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-money-flow",
    FibbersMoneyFlow,
    "Fibbers Money Flow",
    "Where does the money go until payday? What the bills still need and what the goal asks to save; tap the bills for the list (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-next-steps",
    FibbersNextSteps,
    "Fibbers Next Steps",
    "What should we do next? Two or three steps in words, the largest amount at stake first (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-bills",
    FibbersBills,
    "Fibbers Bills",
    "Which bills are coming? The bills of this pay period still to pay, late ones in red, and all of them in a dialog (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-income",
    FibbersIncome,
    "Fibbers Income",
    "What still comes in? Every salary and allowance with the date it is expected, late ones marked (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-transfer-plan",
    FibbersTransferPlan,
    "Fibbers Transfer Plan",
    "When do we move how much? A transfer to savings on each payday until the goal date, the next one marked (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-what-if",
    FibbersWhatIf,
    "Fibbers What If",
    "What if we spend more or less? Slide over a few daily amounts and see where the savings end on the goal date (needs fibbers-bridge 0.10, admin only).",
  ],
  [
    "fibbers-period-math",
    FibbersPeriodMath,
    "Fibbers Period Math",
    "What does a normal pay period leave? What comes in, what bills and savings take, and what is free; parts Fibbers Bridge does not report yet say so (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-month-strip",
    FibbersMonthStrip,
    "Fibbers Month Strip",
    "Which months were heavy? Thirteen months of spending against usual, with what went to savings; tap one to show it on the Past page (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-month-summary",
    FibbersMonthSummary,
    "Fibbers Month Summary",
    "What happened in that month? A verdict and what came in, was spent and was saved, each against usual; previous and next move the Past page (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-standouts",
    FibbersStandouts,
    "Fibbers Standouts",
    "What was different from usual? The categories above or below usual in the month the Past page shows; each opens its months and shops (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-category-list",
    FibbersCategoryList,
    "Fibbers Category List",
    "Where did it go? The categories of the month the Past page shows, each against usual; opens shops, the month-by-month table and the payments (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-questions",
    FibbersQuestions,
    "Fibbers Questions",
    "What does the system not know yet? Shops whose payments have no category, each with a button to give it one (needs fibbers-bridge 0.10 and an admin).",
  ],
  [
    "fibbers-transactions",
    FibbersTransactions,
    "Fibbers Transactions",
    "What was paid lately? The newest payments of the bank accounts, with chips per account, money in or transfers, and a search box (needs fibbers-bridge 0.10).",
  ],
  [
    "fibbers-bank-status",
    FibbersBankStatus,
    "Fibbers Bank Status",
    "Is the bank data fresh? When each bank was last read, the reads used today, and a button to read it now (needs fibbers-bridge 0.10).",
  ],
];

CARDS.forEach(([tag, cls]) => {
  if (!customElements.get(tag)) customElements.define(tag, cls);
});

/**
 * ALIASES — old names that keep a dashboard working after a card was
 * renamed or merged: `[old tag, the card it now is]`. They are not in the
 * card picker.
 */
const ALIASES: [tag: string, cls: CustomElementConstructor][] = [
  ["fibbers-day-budget", FibbersToday],
  ["fibbers-week-budget", FibbersToday],
  ["fibbers-money-health", FibbersNextSteps],
  ["fibbers-savings-target", FibbersGoal],
  ["fibbers-fixed-costs", FibbersBills],
  ["fibbers-savings-history", FibbersMonthStrip],
  ["fibbers-bank-breakdown", FibbersCategoryList],
];

ALIASES.forEach(([tag, cls]) => {
  if (!customElements.get(tag))
    customElements.define(tag, class extends cls {});
});

/**
 * DEPRECATED — the finance cards the Today, Plan, Past and Accounts pages
 * replace: `old tag → what to use instead`. They keep working until the
 * dashboards that use them are switched; the picker says so.
 */
const DEPRECATED: Record<string, string> = {
  "fibbers-finance": "the Today, Plan, Past and Accounts pages",
  "fibbers-finance-overview": "fibbers-today and fibbers-money-flow",
  "fibbers-savings-goal": "fibbers-goal",
  "fibbers-savings-forecast": "fibbers-goal and fibbers-what-if",
  "fibbers-budget": "fibbers-category-list",
  "fibbers-groceries": "fibbers-category-list",
  "fibbers-savings-account": "fibbers-accounts",
  "fibbers-bank-periods": "fibbers-month-summary",
};

const DOCS_URL = "https://elian0213.github.io/fibbers-home-assistant/";
window.customCards ??= [];
const registry = window.customCards;
CARDS.forEach(([tag, , name, description]) => {
  const instead = DEPRECATED[tag];
  if (!registry.some((c) => c.type === tag)) {
    registry.push({
      type: tag,
      name: instead ? `${name} (deprecated)` : name,
      description: instead
        ? `Deprecated: use ${instead}. ${description}`
        : description,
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
