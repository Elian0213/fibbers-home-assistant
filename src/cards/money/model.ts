/* ================================================================== *
 * model — reads the budget helpers and sensors out of hass for
 * fibbers-agreements and fibbers-expense. All figures come from entities; the
 * entity ids follow packages/finance.yaml and each can be overridden in config.
 *
 *   input_select.financieel_plan                 plan ("Zoals nu" / "Realistisch" / "Minimaal")
 *   input_number.budget_<categorie>_<plan>       budget per category per plan
 *   sensor.uitgaven_<categorie>_periode          spent this pay period (+ `transactions`)
 *   input_datetime.salarisdag                    payday (its day of the month)
 *   sensor.bank_next_payday                      fibbers-bridge pay period (wins when present)
 * ================================================================== */
import { langOf } from "@shared/i18n";
import type {
  HassEntity,
  HomeAssistant,
  LovelaceCardConfig,
} from "@/types/home-assistant";

import {
  bridgePeriod,
  dayBudget,
  payPeriod,
  todayPossible,
  type PayPeriod,
} from "./period";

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

/** Config keys both cards accept (all optional, defaults as above). */
export interface FinanceConfig extends LovelaceCardConfig {
  plan_entity?: string;
  payday_entity?: string;
  /** Spent today across the flexible categories; else summed from `transactions`. */
  today_entity?: string;
  categories?: string[];
  /** fibbers-bridge sensor prefix (`sensor.<bank>_next_payday`); default "bank". */
  bank?: string;
}

/** One booking from the bank import or a manual entry. */
interface Transaction {
  date: string;
  amount: number;
  shop?: string;
}

/** One budget category in the current plan and period. */
export interface Category {
  key: string;
  budget: number;
  spent: number;
  transactions: Transaction[];
}

export interface FinanceModel {
  now: Date;
  period: PayPeriod;
  flex: Category[];
  /** Day budget minus today's spending, at least 0. */
  todayPossible: number;
}

/** "Zoals nu" → "zoals_nu", the suffix of the per-plan budget helpers. */
const planSlug = (plan: string): string =>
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

/** Read the budgets and what was spent for `now` from hass. */
export function readFinance(
  hass: HomeAssistant,
  cfg: FinanceConfig,
  now = new Date(),
): FinanceModel {
  const st = (id: string): HassEntity | undefined => hass.states[id];
  const plan = planSlug(
    st(cfg.plan_entity || "input_select.financieel_plan")?.state || "Zoals nu",
  );
  const period =
    bridgePeriod(hass, cfg.bank || "bank", now) ??
    payPeriod(
      now,
      paydayOf(st(cfg.payday_entity || "input_datetime.salarisdag")),
    );
  const flex = (cfg.categories || FLEX_CATEGORIES).map((key) => {
    const spent = st(`sensor.uitgaven_${key}_periode`);
    return {
      key,
      budget: num(st(`input_number.budget_${key}_${plan}`)),
      spent: num(spent),
      transactions: transactionsOf(spent),
    };
  });
  const sum = (f: (c: Category) => number): number =>
    flex.reduce((a, c) => a + f(c), 0);

  const today = isoDay(now);
  const todaySpent = cfg.today_entity
    ? num(st(cfg.today_entity))
    : sum((c) =>
        c.transactions
          .filter((t) => t.date.slice(0, 10) === today)
          .reduce((a, t) => a + Number(t.amount), 0),
      );
  // The day budget is set at the start of the day, so today's own spending comes
  // off once, not out of the budget it is measured against too.
  const perDay = dayBudget(
    sum((c) => c.budget),
    sum((c) => c.spent) - todaySpent,
    period.daysLeft,
  );
  return {
    now,
    period,
    flex,
    todayPossible: todayPossible(perDay, todaySpent),
  };
}

/** "€ 1.250" in the user's locale; `decimals` for cents. */
export function fmtEuro(hl: unknown, n: number, decimals = 0): string {
  const lang = langOf(hl);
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

/** The config keys every finance card's editor shows. */
export const FINANCE_SCHEMA = [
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
