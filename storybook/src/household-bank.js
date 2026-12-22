/* The demo household's bank history for the Past and Accounts stories: a
 * fake Fibbers Bridge answering spending_table, categories, bank_query,
 * bank_transactions, transactions, set_category, bank_refresh,
 * savings_accounts and bank_accounts over thirteen invented months, March 2030 to March 2031
 * (today is 3 March 2031), for three accounts: Joint, Sam and Robin.
 * Every shop, amount and category is made up. */

const CATEGORIES = [
  ["groceries", "Groceries", 410, ["Fresh Corner", "Daily Basket"]],
  ["rent", "Rent", 980, ["Landlord Co"]],
  ["utilities", "Utilities", 210, ["Gridline Energy", "Polder Water"]],
  ["shopping", "Shopping", 160, ["Gadget Hub", "Bookworm"]],
  ["transport", "Transport", 140, ["Fuel Stop", "Metro Card"]],
  ["eating_out", "Eating out", 120, ["Noodle Bar", "Pizza Planet"]],
  ["hobbies", "Hobbies", 70, ["Climb Hall"]],
  // The bridge's catch-all: payments no rule has a category for.
  ["overig", "Other", 60, ["Corner Kiosk", "Market Stall", "Webshop 24"]],
];

// How each month leans, per category offset; the running month has begun.
const LEAN = [1, 0.9, 1.1, 1, 0.95, 1.4, 1, 0.7, 1.05, 1, 0.92, 1.35];
const RUNNING = 0.1;
// A heavy summer and February, a light autumn.
const MONTH = [1, 1, 1, 1.3, 1.1, 1, 0.75, 1, 1, 1, 0.95, 1.25];

const SAVED = [300, 450, 0, 300, -200, 300, 500, 300, 300, 650, 300, 0, 0];
const SAVED_IN = [300, 450, 400, 300, 0, 300, 500, 300, 300, 650, 300, 0, 0];

const pad = (n) => String(n).padStart(2, "0");
const lastDay = (y, m) => new Date(y, m, 0).getDate();

// Thirteen months, March 2030 to the running March 2031.
const MONTHS = Array.from({ length: 13 }, (_, i) => {
  const y = 2030 + Math.floor((2 + i) / 12);
  const m = ((2 + i) % 12) + 1;
  const ym = `${y}-${pad(m)}`;
  const running = i === 12;
  return {
    key: ym,
    start: `${ym}-01`,
    end: running ? "2031-03-03" : `${ym}-${pad(lastDay(y, m))}`,
    partial: running,
  };
});

// The same thirteen as pay periods, from the 25th.
const PERIODS = MONTHS.map((c, i) => {
  const [y, m] = c.key.split("-").map(Number);
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  return {
    ...c,
    key: `${prev}-25`,
    start: `${prev}-25`,
    end: i === 12 ? "2031-03-03" : `${c.key}-24`,
  };
});

const value = (base, c, i) =>
  i === 12
    ? Math.round(base * RUNNING)
    : Math.round(base * LEAN[(i + c) % 12] * MONTH[i]);

// As the bridge flags a cell: against the average of the other complete
// columns, by more than `pct` of it and more than 10.
function flagged(values, partial, pct = 25) {
  const done = values.filter((_, i) => !partial[i]);
  const sum = done.reduce((a, v) => a + v, 0);
  const average = sum / done.length;
  return {
    average: Math.round(average * 100) / 100,
    flags: values.map((v, i) => {
      if (partial[i] || done.length < 2) return null;
      const usual = (sum - v) / (done.length - 1);
      const room = Math.max((Math.abs(usual) * pct) / 100, 10);
      if (v - usual > room) return "above";
      if (usual - v > room) return "below";
      return "normal";
    }),
    total: done.reduce((a, v) => a + v, 0),
    total_with_partial: values.reduce((a, v) => a + v, 0),
  };
}

/** The Past page's table: `q.periods` columns per pay period, else per month. */
export function spendingTable(q = {}) {
  const columns = q.periods ? PERIODS : MONTHS;
  const partial = columns.map((c) => c.partial);
  const rows = CATEGORIES.map(([key, label, base], c) => {
    const values = columns.map((_, i) => value(base, c, i));
    return {
      category: key,
      label,
      icon: "mdi:tag",
      values,
      ...flagged(values, partial),
    };
  });
  const totals = columns.map((_, i) =>
    rows.reduce((a, r) => a + r.values[i], 0),
  );
  // Two salaries, and an allowance every fourth month; the running month
  // has had one salary so far.
  const income = columns.map((c, i) =>
    c.partial ? 1960 : 3670 + (i % 4 === 0 ? 260 : 0),
  );
  return {
    basis: q.periods ? "period" : "month",
    month_basis: "paid",
    columns,
    rows,
    total: { values: totals, ...flagged(totals, partial, 15) },
    income: { values: income, ...flagged(income, partial) },
    savings: {
      values: SAVED,
      in: SAVED_IN,
      out: SAVED_IN.map((v, i) => v - SAVED[i]),
      ...flagged(SAVED, partial),
    },
    threshold: { pct: 25, min: 10, total_pct: 15 },
  };
}

const payment = (id, date, time, amount, shop, rest) => ({
  id,
  date,
  time,
  amount,
  currency: "EUR",
  title: shop,
  counterparty: shop,
  description: `${shop.toUpperCase()} SOMETOWN`,
  note: null,
  category: null,
  category_label: null,
  category_source: null,
  transfer_account: null,
  pending: false,
  ...rest,
});

// Each category's month split over its shops, two payments a shop.
const SPENDING = MONTHS.flatMap((month, i) =>
  CATEGORIES.flatMap(([key, label, base, shops], c) => {
    const total = value(base, c, i) * 100;
    const parts = shops.length * 2;
    const days = Number(month.end.slice(8));
    return Array.from({ length: parts }, (_, p) => {
      const cents =
        p === parts - 1
          ? total - Math.floor(total / parts) * (parts - 1)
          : Math.floor(total / parts);
      const day = Math.min(days, 2 + ((p * 7 + c * 3) % 27));
      return payment(
        `${month.key}-${key}-${p}`,
        `${month.key}-${pad(day)}`,
        `${pad(8 + ((p + c) % 12))}:${pad((p * 13) % 60)}`,
        -cents / 100,
        shops[p % shops.length],
        {
          category: key,
          category_label: label,
          category_source: key === "overig" ? null : "rule",
          kind: "expense",
          account: c % 2 ? "Sam" : "Joint",
        },
      );
    });
  }),
);

// The salaries on the 25th, and the next morning Robin's share to Joint
// and Joint's step to savings.
const MOVES = MONTHS.filter((m) => !m.partial).flatMap(({ key }, i) => [
  payment(`${key}-pay-robin`, `${key}-25`, null, 2400, "Northwind Ltd", {
    kind: "income",
    account: "Robin",
  }),
  payment(`${key}-pay-sam`, `${key}-25`, null, 1270, "Harbor Café", {
    kind: "income",
    account: "Sam",
  }),
  payment(`${key}-share-out`, `${key}-26`, "07:00", -1500, "To Joint", {
    kind: "transfer",
    transfer_account: "Joint",
    account: "Robin",
  }),
  payment(`${key}-share-in`, `${key}-26`, "07:00", 1500, "From Robin", {
    kind: "transfer",
    transfer_account: "Robin",
    account: "Joint",
  }),
  ...[
    ["save", -SAVED_IN[i]],
    ["unsave", SAVED_IN[i] - SAVED[i]],
  ]
    .filter(([, amount]) => amount)
    .map(([name, amount]) =>
      payment(`${key}-${name}`, `${key}-26`, "07:05", amount, "Trip pot", {
        kind: "transfer",
        transfer_account: "Trip pot",
        account: "Joint",
      }),
    ),
]);

/** The savings sensor's `months`: in, out and net per month, oldest first. */
export const savingsMonths = () =>
  MONTHS.map(({ key }, i) => ({
    month: key,
    in: SAVED_IN[i],
    out: SAVED_IN[i] - SAVED[i],
    net: SAVED[i],
  }));

const PAYMENTS = [...SPENDING, ...MOVES].sort((a, b) =>
  `${b.date}${b.time ?? ""}`.localeCompare(`${a.date}${a.time ?? ""}`),
);

/** One account's payments, newest first: what its balance sensor carries. */
export const accountPayments = (account) =>
  PAYMENTS.filter((t) => t.account === account);

// The balance sensors' entity ids, as the transactions command takes them.
const ACCOUNT_OF = {
  "sensor.examplebank_joint_balance": "Joint",
  "sensor.examplebank_sam_balance": "Sam",
  "sensor.examplebank_robin_balance": "Robin",
};

function accountPage(q) {
  const all = accountPayments(ACCOUNT_OF[q.entity_id]).filter(
    (t) => !q.kind || t.kind === q.kind,
  );
  const from = q.before ? all.findIndex((t) => t.id === q.before) + 1 : 0;
  const rows = all.slice(from);
  const limit = q.limit ?? 50;
  return { transactions: rows.slice(0, limit), has_more: rows.length > limit };
}

const inRange = (t, start, end) =>
  (!start || t.date >= start) && (!end || t.date <= end);

function bankTransactions(q = {}) {
  const rows = PAYMENTS.filter((t) => inRange(t, q.start_date, q.end_date));
  const limit = q.limit ?? rows.length;
  return { transactions: rows.slice(0, limit), has_more: rows.length > limit };
}

function bankQuery(q = {}) {
  const r = q.range?.months
    ? { start: MONTHS[MONTHS.length - q.range.months].start }
    : q.range || {};
  const rows = PAYMENTS.filter(
    (t) =>
      inRange(t, r.start, r.end) &&
      t.kind === "expense" &&
      (!q.categories || q.categories.includes(t.category)),
  );
  const by = new Map();
  rows.forEach((t) => {
    const k = (q.group_by || []).includes("shop") ? t.counterparty : "";
    const g = by.get(k) || { key: k ? { shop: k } : {}, total: 0, count: 0 };
    g.total = Math.round((g.total - t.amount) * 100) / 100;
    g.count += 1;
    by.set(k, g);
  });
  const out = [...by.values()].sort((a, b) => b.total - a.total);
  return {
    range: { start: r.start, end: r.end },
    total: out.reduce((a, g) => a + g.total, 0),
    count: rows.length,
    rows: q.limit ? out.slice(0, q.limit) : out,
  };
}

const categories = () => ({
  categories: CATEGORIES.map(([key, label], order) => ({
    key,
    label,
    icon: "mdi:tag",
    order,
    builtin: false,
  })),
});

// A read was asked for too soon after the last one.
const bankRefresh = () => ({
  results: [
    {
      entry_id: "examplebank",
      title: "Example Bank",
      status: "skipped_hourly_limit",
      retry_in_min: 22,
      message: null,
      reads_today: { joint: 2, sam: 1, robin: 1 },
    },
  ],
});

// The household's two savings accounts, one only seen in transfers.
const savingsAccounts = () => ({
  accounts: [
    {
      id: "save_main",
      name: "Rainy day",
      number: "···4321",
      linked: true,
      renamed: true,
    },
    {
      id: "save_trip",
      name: "Trip pot",
      number: "···8765",
      linked: false,
      renamed: true,
    },
  ],
});

// Which savings account is the goal's; admin only in the bridge.
const bankAccounts = () => ({
  banks: [
    {
      entry_id: "examplebank",
      bank: "Example Bank",
      last_sync: null,
      accounts: savingsAccounts().accounts.map((a) => ({
        key: a.id,
        name: a.name,
        number: a.number,
        type: "SVGS",
        balance: null,
        currency: "EUR",
        linked: a.linked,
        savings_goal: a.id === "save_trip",
      })),
    },
  ],
});

const COMMANDS = {
  spending_table: spendingTable,
  categories,
  bank_query: bankQuery,
  bank_transactions: bankTransactions,
  transactions: accountPage,
  set_category: (q) => ({ id: q.transaction_id, category: q.category }),
  bank_refresh: bankRefresh,
  savings_accounts: savingsAccounts,
  bank_accounts: bankAccounts,
};

/** The fake bridge's answer to `msg`, or undefined when it isn't one of these. */
export default function householdBankWs(msg) {
  const name = String(msg?.type || "").replace(/^fibbers_bridge\//, "");
  const fn = COMMANDS[name];
  if (!fn) return undefined;
  const { type: _type, ...params } = msg;
  return Promise.resolve(structuredClone(fn(params)));
}
