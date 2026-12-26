/* The household of past-accounts.json, for the pay period cards: thirteen pay
 * periods up to Monday 3 March 2031, as fibbers-bridge 0.16.0 gives them. */
import data from "../../src/cards/finance/lib/fixtures/past-accounts.json";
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

// ---- the payments ----------------------------------------------------------

const KEYS = Object.fromEntries(
  Object.entries(CATEGORIES).map(([label, [key]]) => [label, key]),
);
export const KIOSK = { id: "shop-kiosk", name: "Corner Kiosk" };

/** The pictures have the company's full name. */
const TITLES = { Northwind: "Northwind Ltd" };

/** One row of `money_flow`. */
const flowItem = (flow, row, i) => {
  const title = TITLES[row.title] ?? row.title ?? row.to;
  const out = flow === "out";
  return {
    id: `${flow}-${i}`,
    flow,
    date: row.date,
    time: row.time,
    booked: row.date,
    amount: row.amount,
    currency: "EUR",
    title,
    counterparty: title,
    description:
      row.method === "card"
        ? `${title} ELMSIDE NLD`
        : row.text.replace(/NL00TEST0*(\d{4})/g, "NL..$1"),
    note: null,
    detail: row.detail,
    method: row.method,
    category: out ? KEYS[row.category] : null,
    category_label: out ? row.category : null,
    category_source: out ? "rule" : null,
    kind: { in: "income", out: "expense", moved: "transfer" }[flow],
    income: row.income ?? null,
    transfer_account: row.to ?? null,
    account: row.account ?? row.from,
    question: title === KIOSK.name ? KIOSK : null,
    ...(flow === "moved"
      ? {
          from: row.from,
          to: row.to,
          savings: row.to === "Trip pot" ? "in" : null,
          count: 1,
        }
      : {}),
  };
};

const ROWS = Object.entries(data.money_flow.rows).flatMap(([flow, rows]) =>
  rows.map((row, i) => flowItem(flow, row, i)),
);

const ACCOUNT_FIELDS = ["from", "to", "title"];
const accountsNamed = (row) =>
  Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      ACCOUNT_FIELDS.includes(key) && value === "Joint"
        ? named({ account: value }).account
        : value,
    ]),
  );

const newest = (a, b) =>
  `${b.date} ${b.time ?? ""}`.localeCompare(`${a.date} ${a.time ?? ""}`);

/** An earlier period: what the table says, as one payment each. */
const earlierRows = (p) => [
  flowItem(
    "in",
    {
      date: p.start,
      time: null,
      title: "Northwind",
      text: "",
      detail: "Salary",
      method: null,
      account: "Robin",
      amount: p.came_in,
      income: "salary",
    },
    p.start,
  ),
  ...p.categories.map((c, i) =>
    flowItem(
      "out",
      {
        date: p.end,
        time: "17:42",
        title: c.category === "Rent" ? "Landlord Co" : "Fresh Corner",
        text: "",
        detail: null,
        method: "card",
        account: "Joint",
        amount: -c.amount,
        category: c.category,
      },
      `${p.start}-${i}`,
    ),
  ),
];

/** `money_flow` of these rows, or of `change(rows)`. */
export const moneyFlow =
  (change = (rows) => rows) =>
  ({ flow, period = 0, limit = 50, before, search = "" }) => {
    const about = PERIODS[LAST + period];
    const all = (period ? earlierRows(about) : change(ROWS)).toSorted(newest);
    const q = search.toLowerCase().replace(",", ".");
    const found = all.filter(
      (r) =>
        (flow === "all" || r.flow === flow) &&
        [r.title, r.category_label ?? "", Math.abs(r.amount).toFixed(2)].some(
          (text) => text.toLowerCase().includes(q),
        ),
    );
    const from = before ? found.findIndex((r) => r.id === before) + 1 : 0;
    const total = (name) =>
      cents(
        all
          .filter((r) => r.flow === name)
          .reduce((sum, r) => sum + r.amount, 0),
      );
    return {
      since: about.start,
      totals: { in: total("in"), out: total("out"), moved: total("moved") },
      transactions: named(found.slice(from, from + limit)).map(accountsNamed),
      has_more: found.length > from + limit,
    };
  };

/** What this household's bridge answers; `change` makes another table. */
const pastAnswers = (change = (table) => table, more = {}) => ({
  spending_table: (q, usual) =>
    q.periods ? named(change(periodTable(q))) : usual,
  money_flow: moneyFlow(),
  categories: () => ({
    categories: Object.entries(CATEGORIES).map(
      ([label, [key, icon]], order) => ({
        key,
        label: named({ label }).label,
        icon: `solar:${icon}-bold-duotone`,
        order,
        builtin: true,
      }),
    ),
  }),
  // The shops of a category since payday.
  bank_query: ({ categories = [], range }, usual) => {
    if (range?.start !== PERIODS[LAST].start) return usual;
    const shops = new Map();
    ROWS.filter((r) => categories.includes(r.category)).forEach((r) => {
      const shop = shops.get(r.title) ?? { total: 0, count: 0 };
      shops.set(r.title, {
        key: { shop: r.title },
        total: cents(shop.total - r.amount),
        count: shop.count + 1,
      });
    });
    const rows = [...shops.values()].sort((a, b) => b.total - a.total);
    return {
      range,
      total: cents(rows.reduce((sum, r) => sum + r.total, 0)),
      count: rows.length,
      rows,
    };
  },
  ...more,
});

/** A hass with this household; `change` makes another table of it. */
export const pastHass = (change, patch = {}, more = {}) =>
  householdHass(
    { "sensor.household_day_budget": dayBudget(), ...patch },
    { send: answering(pastAnswers(change, more)) },
  );

/** A hass whose `money_flow` has other rows. */
export const flowHass = (change, more = {}) =>
  pastHass(undefined, {}, { money_flow: moneyFlow(change), ...more });

/** The same household on 24 December 2031, in a pay period over New Year. */
export function newYearHass() {
  const [state, attributes] = dayBudget();
  const today = "2031-12-24";
  const starts = [
    "2031-03-24",
    "2031-04-24",
    "2031-05-23",
    "2031-06-24",
    "2031-07-24",
    "2031-08-22",
    "2031-09-24",
    "2031-10-24",
    "2031-11-24",
    "2031-12-18",
  ];
  const dayBefore = (iso) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  };
  return pastHass(
    (table) => ({
      ...table,
      columns: starts.map((start, i) => ({
        key: start,
        start,
        end: starts[i + 1] ? dayBefore(starts[i + 1]) : today,
        partial: !starts[i + 1],
      })),
    }),
    {
      "sensor.household_day_budget": [
        state,
        {
          ...attributes,
          today: { ...attributes.today, date: today },
          period: {
            ...attributes.period,
            start: "2031-12-18",
            end: "2032-01-24",
          },
          calculation: {
            ...attributes.calculation,
            next_payday: { date: "2032-01-25", person: "Sam" },
          },
        },
      ],
    },
  );
}
