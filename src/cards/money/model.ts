/* ================================================================== *
 * model — reads the finance helpers and sensors out of hass into one plain
 * object every finance card renders from. All figures come from entities; the
 * entity ids follow packages/finance.yaml and each can be overridden in config.
 *
 *   input_select.financieel_plan                 plan ("Zoals nu" / "Realistisch" / "Minimaal")
 *   input_number.budget_<categorie>_<plan>       budget per category per plan
 *   sensor.uitgaven_<categorie>_periode          spent this pay period (+ `transactions`)
 *   input_number.inkomen_plan, input_number.spaargeld, input_number.spaardoel_*
 *   input_datetime.salarisdag                    payday (its day of the month)
 *   sensor.bank_next_payday                      fibbers-bridge pay period (wins when present)
 * ================================================================== */
import { langOf, t as translate } from "@shared/i18n";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardConfig,
} from "@/types/home-assistant";

import {
  bridgePeriod,
  budgetStatus,
  dayBudget,
  payPeriod,
  schedule,
  todayPossible,
  type BudgetStatus,
  type PayPeriod,
} from "./period";

export const FIXED_CATEGORIES = ["wonen", "vaste_lasten"];
export const FLEX_CATEGORIES = [
  "boodschappen",
  "eten_buiten",
  "kleding",
  "winkelen",
  "uitjes",
  "vervoer",
  "eenmalig",
  "overig",
];

/** Config keys every finance card accepts (all optional, defaults as above). */
export interface FinanceConfig extends LovelaceCardConfig {
  plan_entity?: string;
  payday_entity?: string;
  income_entity?: string;
  savings_entity?: string;
  /** Two milestones and the final goal, each an input_number. */
  goal_1_entity?: string;
  goal_2_entity?: string;
  goal_3_entity?: string;
  /** What the savings are for, and what the milestones are called. */
  goal_name?: string;
  goal_1_name?: string;
  goal_2_name?: string;
  goal_3_name?: string;
  /** Spent today across the flexible categories; else summed from `transactions`. */
  today_entity?: string;
  categories?: string[];
  fixed_categories?: string[];
  /** fibbers-bridge sensor prefix (`sensor.<bank>_next_payday`); default "bank". */
  bank?: string;
}

/** One booking from the bank import or a manual entry. */
export interface Transaction {
  date: string;
  amount: number;
  shop?: string;
}

/** One budget category in the current plan and period. */
export interface Category {
  key: string;
  fixed: boolean;
  budget: number;
  spent: number;
  transactions: Transaction[];
}

export interface FinanceModel {
  now: Date;
  period: PayPeriod;
  plan: string;
  plans: string[];
  income: number;
  savings: number;
  /** Milestone 1, milestone 2 and the final goal. */
  goals: [number, number, number];
  flex: Category[];
  fixed: Category[];
  flexBudget: number;
  flexSpent: number;
  fixedBudget: number;
  fixedSpent: number;
  /** income − every budget in the selected plan: what the plan saves per period. */
  planSaving: number;
  todaySpent: number;
  /** Flexible money per remaining day. */
  dayBudget: number;
  /** Day budget minus today's spending, at least 0. */
  todayPossible: number;
  /** Flexible spend expected by today on an even spread. */
  schedule: number;
  status: BudgetStatus;
  /** What the plan saves per period for any plan name (for the forecast). */
  savingFor(plan: string): number;
}

/** "Zoals nu" → "zoals_nu", the suffix of the per-plan budget helpers. */
export const planSlug = (plan: string): string =>
  plan
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

const num = (st: HassEntity | undefined): number => {
  const n = Number(st?.state);
  return Number.isFinite(n) ? n : 0;
};

/** The local date as YYYY-MM-DD (transactions are dated that way). */
export const isoDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function transactionsOf(st: HassEntity | undefined): Transaction[] {
  const raw = st?.attributes.transactions;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (t): t is Transaction =>
      !!t && typeof t.date === "string" && Number.isFinite(Number(t.amount)),
  );
}

function paydayOf(st: HassEntity | undefined): number {
  if (!st) return 25;
  const a = st.attributes;
  if (a.day != null) return Number(a.day) || 25; // input_datetime with a date
  const n = Number(st.state);
  if (Number.isFinite(n) && n >= 1 && n <= 31) return n; // input_number
  const parsed = Date.parse(st.state);
  return Number.isNaN(parsed) ? 25 : new Date(parsed).getDate();
}

/** Read the whole finance picture for `now` from hass. */
export function readFinance(
  hass: HomeAssistant,
  cfg: FinanceConfig,
  now = new Date(),
): FinanceModel {
  const st = (id: string): HassEntity | undefined => hass.states[id];
  const planSt = st(cfg.plan_entity || "input_select.financieel_plan");
  const plan = planSt?.state || "Zoals nu";
  const plans: string[] = Array.isArray(planSt?.attributes.options)
    ? planSt.attributes.options
    : [plan];
  const period =
    bridgePeriod(hass, cfg.bank || "bank", now) ??
    payPeriod(
      now,
      paydayOf(st(cfg.payday_entity || "input_datetime.salarisdag")),
    );

  const budgetOf = (key: string, p: string): number =>
    num(st(`input_number.budget_${key}_${planSlug(p)}`));
  const cat = (key: string, fixed: boolean): Category => {
    const spentSt = st(`sensor.uitgaven_${key}_periode`);
    return {
      key,
      fixed,
      budget: budgetOf(key, plan),
      spent: num(spentSt),
      transactions: transactionsOf(spentSt),
    };
  };
  const flexKeys = cfg.categories || FLEX_CATEGORIES;
  const fixedKeys = cfg.fixed_categories || FIXED_CATEGORIES;
  const flex = flexKeys.map((k) => cat(k, false));
  const fixed = fixedKeys.map((k) => cat(k, true));
  const sum = (cs: Category[], f: (c: Category) => number): number =>
    cs.reduce((a, c) => a + f(c), 0);

  const income = num(st(cfg.income_entity || "input_number.inkomen_plan"));
  const flexBudget = sum(flex, (c) => c.budget);
  const flexSpent = sum(flex, (c) => c.spent);
  const fixedBudget = sum(fixed, (c) => c.budget);
  const today = isoDay(now);
  const todaySt = cfg.today_entity ? st(cfg.today_entity) : undefined;
  const todaySpent = todaySt
    ? num(todaySt)
    : sum(flex, (c) =>
        c.transactions
          .filter((t) => t.date.slice(0, 10) === today)
          .reduce((a, t) => a + Number(t.amount), 0),
      );
  // The day budget is set at the start of the day, so today's own spending comes
  // off "Vandaag mogelijk" once, not out of the budget it is measured against too.
  const perDay = dayBudget(flexBudget, flexSpent - todaySpent, period.daysLeft);
  const sched = schedule(flexBudget, period.day, period.days);
  const savingFor = (p: string): number =>
    income -
    [...flexKeys, ...fixedKeys].reduce((a, k) => a + budgetOf(k, p), 0);

  return {
    now,
    period,
    plan,
    plans,
    income,
    savings: num(st(cfg.savings_entity || "input_number.spaargeld")),
    goals: [
      num(st(cfg.goal_1_entity || "input_number.spaardoel_1")),
      num(st(cfg.goal_2_entity || "input_number.spaardoel_2")),
      num(st(cfg.goal_3_entity || "input_number.spaardoel_3")),
    ],
    flex,
    fixed,
    flexBudget,
    flexSpent,
    fixedBudget,
    fixedSpent: sum(fixed, (c) => c.spent),
    planSaving: savingFor(plan),
    todaySpent,
    dayBudget: perDay,
    todayPossible: todayPossible(perDay, todaySpent),
    schedule: sched,
    status: budgetStatus(flexSpent, flexBudget, sched),
    savingFor,
  };
}

/** The name of the savings goal and of its milestone `i` (1–3), from config or the defaults. */
export function goalNames(
  hl: unknown,
  cfg: FinanceConfig,
): { pot: string; levels: [string, string, string] } {
  return {
    pot: cfg.goal_name || translate(hl, "finance.pot"),
    levels: [
      cfg.goal_1_name || translate(hl, "finance.goal_1"),
      cfg.goal_2_name || translate(hl, "finance.goal_2"),
      cfg.goal_3_name || translate(hl, "finance.goal_3"),
    ],
  };
}

/** "€ 1.250" in the user's locale; `decimals` for cents. */
export function fmtEuro(
  hass: HomeAssistant | undefined,
  n: number,
  decimals = 0,
): string {
  const lang = langOf(hass);
  const opts: Intl.NumberFormatOptions = {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  };
  try {
    return new Intl.NumberFormat(lang, opts).format(n);
  } catch (_) {
    return new Intl.NumberFormat("nl", opts).format(n);
  }
}

/** "aug 2027" in the user's locale. */
export const fmtMonth = (hass: HomeAssistant | undefined, d: Date): string =>
  d.toLocaleDateString(langOf(hass), { month: "short", year: "numeric" });

/** Sum of transaction amounts per local day for the last `n` days (oldest first). */
export function dailyTotals(
  txs: Transaction[],
  now: Date,
  n: number,
): { date: Date; total: number }[] {
  const byDay = new Map<string, number>();
  txs.forEach((t) =>
    byDay.set(
      t.date.slice(0, 10),
      (byDay.get(t.date.slice(0, 10)) || 0) + Number(t.amount),
    ),
  );
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - (n - 1 - i),
    );
    return { date, total: byDay.get(isoDay(date)) || 0 };
  });
}

/** The config keys every finance card's editor shows. */
export const FINANCE_SCHEMA = [
  {
    type: "expandable",
    name: "",
    title: "Goal names",
    schema: [
      { name: "goal_name", selector: { text: {} } },
      { name: "goal_1_name", selector: { text: {} } },
      { name: "goal_2_name", selector: { text: {} } },
      { name: "goal_3_name", selector: { text: {} } },
    ],
  },
  {
    type: "expandable",
    name: "",
    title: "Entities (defaults follow packages/finance.yaml)",
    schema: [
      {
        name: "plan_entity",
        selector: { entity: { domain: "input_select" } },
      },
      {
        name: "payday_entity",
        selector: { entity: { domain: ["input_datetime", "input_number"] } },
      },
      { name: "income_entity", selector: { entity: {} } },
      { name: "savings_entity", selector: { entity: {} } },
      { name: "goal_1_entity", selector: { entity: {} } },
      { name: "goal_2_entity", selector: { entity: {} } },
      { name: "goal_3_entity", selector: { entity: {} } },
      { name: "today_entity", selector: { entity: {} } },
      { name: "bank", selector: { text: {} } },
      {
        name: "categories",
        selector: {
          select: {
            multiple: true,
            custom_value: true,
            options: FLEX_CATEGORIES,
          },
        },
      },
    ],
  },
];
