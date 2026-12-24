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
import { FibbersDayPace } from "./cards/money/day-pace";
import { FibbersExpense } from "./cards/money/expense";
import { FibbersBankStatus } from "./cards/money/bank-status";
import { FibbersBills } from "./cards/money/bills";
import { FibbersCategoryList } from "./cards/money/category-list";
import { FibbersCategoryTrend } from "./cards/money/category-trend";
import { FibbersGoal } from "./cards/money/goal";
import { FibbersIncome } from "./cards/money/income";
import { FibbersMoneyFlow } from "./cards/money/money-flow";
import { FibbersMoneyFlowList } from "./cards/money/money-flow-list";
import { FibbersMonthStrip } from "./cards/money/month-strip";
import { FibbersMonthSummary } from "./cards/money/month-summary";
import { FibbersMoveNext } from "./cards/money/move-next";
import { FibbersNextSteps } from "./cards/money/next-steps";
import { FibbersPayPeriod } from "./cards/money/pay-period";
import { FibbersPeriodMath } from "./cards/money/period-math";
import { FibbersPlanLinks } from "./cards/money/plan-links";
import { FibbersQuestions } from "./cards/money/questions";
import { FibbersSavingsCircle } from "./cards/money/savings-circle";
import { FibbersSavingsGrowth } from "./cards/money/savings-growth";
import { FibbersStandouts } from "./cards/money/standouts";
import { FibbersFinanceTitle } from "./cards/money/finance-title";
import { FibbersInsights } from "./cards/money/insights";
import { FibbersToday } from "./cards/money/today";
import { FibbersTransactions } from "./cards/money/transactions";
import { FibbersTransferPlan } from "./cards/money/transfer-plan";
import { FibbersWeek } from "./cards/money/week";
import { FibbersWhatIf } from "./cards/money/what-if";
import "./cards/money/dialogs/bills";
import "./cards/money/dialogs/category";
import "./cards/money/dialogs/change-category";
import "./cards/money/dialogs/coming-in";
import "./cards/money/dialogs/day";
import "./cards/money/dialogs/income";
import "./cards/money/dialogs/left";
import "./cards/money/dialogs/save-amount";
import "./cards/money/dialogs/savings";
import "./cards/money/dialogs/spend";
import "./cards/money/dialogs/month-table";
import "./cards/money/dialogs/payments";
import "./cards/money/dialogs/progress";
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
    "fibbers-accounts",
    FibbersAccounts,
    "Fibbers Accounts",
    "The balance of each bank account, and the savings. Tap one for its payments. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-today",
    FibbersToday,
    "Fibbers Today",
    "What is left of today's budget, as a ring, and the days to payday. Calculate what buying something would do. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-finance-title",
    FibbersFinanceTitle,
    "Fibbers Finance Title",
    "The name of a finance page with one short fact: today's date, the days to the goal, or when the bank was last read.",
  ],
  [
    "fibbers-week",
    FibbersWeek,
    "Fibbers Week",
    "The next seven days: what each can take, and the income, bills, transfers and holidays on it. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-insights",
    FibbersInsights,
    "Fibbers Insights",
    "How it is going: the last seven days next to a usual day, what goes well and what to watch. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-goal",
    FibbersGoal,
    "Fibbers Goal",
    "What is saved, the goal, and whether the current pace gets there. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-money-flow",
    FibbersMoneyFlow,
    "Fibbers Money Flow",
    "What is available until payday: for the bills, for savings and free to spend. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-next-steps",
    FibbersNextSteps,
    "Fibbers Next Steps",
    "Two or three steps in words, the largest amount at stake first. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-savings-circle",
    FibbersSavingsCircle,
    "Fibbers Savings Circle",
    "The savings goal as a circle, with a slice and a row for every transfer until it is full. Needs Fibbers Bridge 0.14.",
  ],
  [
    "fibbers-move-next",
    FibbersMoveNext,
    "Fibbers Move Next",
    "What to move next, when and where: to savings, or to an account that can't pay its fixed costs. Needs Fibbers Bridge 0.14.",
  ],
  [
    "fibbers-day-pace",
    FibbersDayPace,
    "Fibbers Day Pace",
    "What to spend a day, and where the savings end with that, as now and as usual. Needs Fibbers Bridge 0.14.",
  ],
  [
    "fibbers-plan-links",
    FibbersPlanLinks,
    "Fibbers Plan Links",
    "Opens the savings in and out, the fixed costs and what is still coming in. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-bills",
    FibbersBills,
    "Fibbers Bills",
    "The next bills of this pay period, late ones marked. Tap one for all of them. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-income",
    FibbersIncome,
    "Fibbers Income",
    "Every salary and allowance still to come, with its date. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-transfer-plan",
    FibbersTransferPlan,
    "Fibbers Transfer Plan",
    "Every transfer to savings until the goal date, with what is saved after it. Choose the amount for this period. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-what-if",
    FibbersWhatIf,
    "Fibbers What If",
    "Slide over daily amounts to see where the savings end on the goal date. For an admin. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-period-math",
    FibbersPeriodMath,
    "Fibbers Period Math",
    "A normal pay period: what comes in, bills, savings, and what is free per day. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-month-strip",
    FibbersMonthStrip,
    "Fibbers Month Strip",
    "What was spent each month, above or below usual. Tap one to show it on the Past page. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-month-summary",
    FibbersMonthSummary,
    "Fibbers Month Summary",
    "One month: what came in, was spent, was saved and is left. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-standouts",
    FibbersStandouts,
    "Fibbers Standouts",
    "The categories above or below usual in the month shown. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-period",
    FibbersPayPeriod,
    "Fibbers Period",
    "One pay period: its dates, what came in, was spent and was saved, with arrows to the others.",
  ],
  [
    "fibbers-savings-growth",
    FibbersSavingsGrowth,
    "Fibbers Savings Growth",
    "The savings after each pay period, and what was added or taken out.",
  ],
  [
    "fibbers-category-trend",
    FibbersCategoryTrend,
    "Fibbers Category Trend",
    "What each category took in a pay period, next to usual and to the six before it.",
  ],
  [
    "fibbers-category-list",
    FibbersCategoryList,
    "Fibbers Category List",
    "Where the money went in the month shown, largest first, with a table of every month. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-questions",
    FibbersQuestions,
    "Fibbers Questions",
    "Shops without a category, and accounts that may be your own. For an admin. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-money-flow-list",
    FibbersMoneyFlowList,
    "Fibbers Money Flow List",
    "What came in, went out and was moved between accounts since payday.",
  ],
  [
    "fibbers-transactions",
    FibbersTransactions,
    "Fibbers Transactions",
    "The latest payments, per account or kind, with a search field. Needs Fibbers Bridge.",
  ],
  [
    "fibbers-bank-status",
    FibbersBankStatus,
    "Fibbers Bank Status",
    "When each bank was last read, the reads used today, and a button to read it now. Needs Fibbers Bridge.",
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
