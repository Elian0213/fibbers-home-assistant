/* The household of past-accounts.json, for the pay period cards: thirteen pay
 * periods up to Monday 3 March 2031, as fibbers-bridge 0.16.0 gives them. */
import data from "../../src/cards/money/finance/past-accounts.json";
import { answering, dayBudget, householdHass, named } from "./household.js";

const PERIODS = data.pay_periods;
const LAST = PERIODS.length - 1;
const TODAY = "2031-03-03";
const cents = (n) => Math.round(n * 100) / 100;

/** What each category is to the bridge, and its icon in this household. */
const CATEGORIES = {
  Rent: ["wonen", "home-2"],
  Groceries: ["boodschappen", "cart-large-2"],
  Utilities: ["energie_water", "bolt"],
  Shopping: ["winkelen", "bag-4"],
  Transport: ["vervoer", "bus"],
  "Eating out": ["eten_buiten", "chef-hat"],
  Hobbies: ["hobby", "gamepad"],
  Other: ["overig", "menu-dots"],
};

// The bridge's own rule: a quarter and ten euros away from usual.
const flag = (value, usual, pct = 25) => {
  const margin = Math.max((usual * pct) / 100, 10);
  if (value - usual > margin) return "above";
  return usual - value > margin ? "below" : "normal";
};

const line = (all, count, average, pct) => {
  const values = all.slice(-count);
  return {
    values,
    average,
    flags: values.map((v, i) =>
      i === values.length - 1 || !average ? null : flag(v, average, pct),
    ),
    total: cents(values.slice(0, -1).reduce((a, b) => a + b, 0)),
    total_with_partial: cents(values.reduce((a, b) => a + b, 0)),
  };
};

const average = (all) =>
  cents(all.slice(0, -1).reduce((a, b) => a + b, 0) / LAST);

/** `spending_table` with pay periods. */
function periodTable({ periods: count = 13 }) {
  const of = (key) => PERIODS.map((p) => p[key]);
  const row = (key, pct) => line(of(key), count, average(of(key)), pct);
  const none = Array(count).fill(0);
  return {
    basis: "period",
    columns: PERIODS.slice(-count).map(({ start, end }, i) => ({
      key: start,
      start,
      end: i === count - 1 ? TODAY : end,
      partial: i === count - 1,
    })),
    rows: Object.entries(CATEGORIES).map(([label, [category, icon]]) => ({
      category,
      label,
      icon: `solar:${icon}-bold-duotone`,
      ...line(
        PERIODS.map(
          (p) => p.categories.find((c) => c.category === label)?.amount ?? 0,
        ),
        count,
        data.usual[label],
      ),
    })),
    total: row("spent", 15),
    income: row("came_in"),
    came_in: row("came_in"),
    savings: {
      ...row("saved"),
      in: of("saved")
        .slice(-count)
        .map((n) => Math.max(0, n)),
      out: of("saved")
        .slice(-count)
        .map((n) => Math.max(0, -n)),
      after: of("savings_after").slice(-count),
    },
    reimbursed: { values: none },
    other_pots: { values: none },
    left: {
      values: none,
      lines: {
        income: of("came_in").slice(-count),
        reimbursed: none,
        spent: of("spent")
          .slice(-count)
          .map((n) => -n),
        savings: of("saved")
          .slice(-count)
          .map((n) => -n),
        other_pots: none,
      },
    },
    threshold: { pct: 25, min: 10, total_pct: 15 },
  };
}

/** The table, or `change(table)` of it. */
export const pastAnswers = (change = (table) => table) => ({
  spending_table: (q, usual) =>
    q.periods ? named(change(periodTable(q))) : usual,
});

/** A hass with this household; `change` makes another table of it. */
export const pastHass = (change, patch = {}) =>
  householdHass(
    { "sensor.household_day_budget": dayBudget(), ...patch },
    { send: answering(pastAnswers(change)) },
  );
