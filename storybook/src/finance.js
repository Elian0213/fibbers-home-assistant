/* Demo finance entities for the money stories. Everything is made up: round
 * numbers, generic shops, and a savings goal of a rocket to the moon. Dates are
 * relative to today so the pay period, "today" and the 7-day bars always have
 * something to show. */

const DAY = 86400e3;
const PAYDAY = 25;

const CATEGORIES = {
  // category: [zoals nu, realistisch, minimaal]
  wonen: [1000, 1000, 1000],
  vaste_lasten: [400, 400, 400],
  boodschappen: [500, 400, 350],
  eten_buiten: [150, 80, 40],
  kleding: [100, 60, 30],
  winkelen: [150, 80, 40],
  uitjes: [120, 80, 50],
  vervoer: [100, 100, 80],
  eenmalig: [100, 50, 0],
  overig: [80, 50, 30],
};
const PLANS = ["Zoals nu", "Realistisch", "Minimaal"];
const SLUGS = ["zoals_nu", "realistisch", "minimaal"];

const isoDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function periodStart(now) {
  const s = new Date(now.getFullYear(), now.getMonth(), PAYDAY);
  if (s > now) s.setMonth(s.getMonth() - 1);
  return s;
}

// [days after the period start (clamped to today), amount, shop]
const BOOKINGS = {
  boodschappen: [
    [1, 60, "Supermarkt A"],
    [6, 50, "Supermarkt A"],
    [9, 10, "Bakker"],
    [13, 70, "Supermarkt B"],
    [99, 30, "Supermarkt A"], // today
  ],
  eten_buiten: [
    [2, 20, "Snackbar"],
    [8, 40, "Pannenkoekenhuis"],
    [12, 10, "IJssalon"],
  ],
  kleding: [[4, 30, "Kledingwinkel"]],
  winkelen: [
    [5, 25, "Webshop"],
    [15, 15, "Drogist"],
  ],
  uitjes: [
    [11, 30, "Bioscoop"],
    [16, 65, "Pretpark"],
  ],
  vervoer: [[3, 50, "Tankstation"]],
  overig: [[17, 10, "Kiosk"]],
};

export default function addFinance(add) {
  const now = new Date();
  const start = periodStart(now);
  const today = Math.floor((now - start) / DAY);
  const at = (offset) =>
    isoDay(new Date(start.getTime() + Math.min(offset, today) * DAY));

  add("input_select.financieel_plan", "Realistisch", {
    friendly_name: "Financieel plan",
    options: PLANS,
  });
  add("input_datetime.salarisdag", `2026-01-${PAYDAY}`, {
    friendly_name: "Salarisdag",
    has_date: true,
    has_time: false,
    day: PAYDAY,
  });
  add("input_number.inkomen_plan", "3000", { friendly_name: "Inkomen" });
  add("input_number.spaargeld", "16000", { friendly_name: "Spaargeld" });
  add("input_number.spaardoel_1", "20000", { friendly_name: "Lancering" });
  add("input_number.spaardoel_2", "30000", {
    friendly_name: "Baan om de aarde",
  });
  add("input_number.spaardoel_3", "40000", { friendly_name: "Maanlanding" });

  Object.entries(CATEGORIES).forEach(([cat, budgets]) => {
    budgets.forEach((b, i) =>
      add(`input_number.budget_${cat}_${SLUGS[i]}`, String(b), {
        friendly_name: `Budget ${cat} (${PLANS[i]})`,
      }),
    );
    const fixed = cat === "wonen" || cat === "vaste_lasten";
    const transactions = (BOOKINGS[cat] || []).map(([off, amount, shop]) => ({
      date: at(off),
      amount,
      shop,
    }));
    const spent = fixed
      ? budgets[1]
      : transactions.reduce((a, t) => a + t.amount, 0);
    add(`sensor.uitgaven_${cat}_periode`, String(spent), {
      friendly_name: `Uitgaven ${cat}`,
      unit_of_measurement: "€",
      transactions,
    });
  });

  add("sensor.spaarrekening", "16000", {
    friendly_name: "Spaarrekening",
    last_withdrawal: new Date(now.getTime() - 12 * DAY).toISOString(),
    months: [5, 4, 3, 2, 1, 0].map((back) => {
      const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
      return {
        month: isoDay(d).slice(0, 7),
        in: [600, 600, 700, 600, 800, 600][5 - back],
        out: [200, 0, 100, 300, 0, 0][5 - back],
      };
    }),
  });
  add("sensor.boodschappen_reeks", "3", {
    friendly_name: "Boodschappen onder budget",
    weeks: [
      { label: "wk 1", spent: 110, budget: 100 },
      { label: "wk 2", spent: 90, budget: 100 },
      { label: "wk 3", spent: 80, budget: 100 },
      { label: "wk 4", spent: 95, budget: 100 },
    ],
  });
  add("counter.karaoke_avonden", "1", { friendly_name: "Karaoke-avonden" });
  add("counter.donuts", "3", { friendly_name: "Donuts deze week" });
  add(
    "input_text.wachtlijst",
    JSON.stringify([
      {
        name: "Opblaasbare flamingo",
        added: new Date(now - 20 * 3.6e6).toISOString(),
      },
      { name: "Theremin", added: new Date(now - 50 * 3.6e6).toISOString() },
    ]),
    { friendly_name: "Wachtlijst" },
  );
  add("input_boolean.racefiets_verkocht", "off", {
    friendly_name: "Oude racefiets verkopen",
  });
  add("input_boolean.salaris_verdeeld", "on", {
    friendly_name: "Salaris verdeeld",
  });
  add("input_boolean.vraag_extra_inkomen", "off", {
    friendly_name: "Vraag extra inkomen",
  });
  add("input_number.extra_inkomen", "200", { friendly_name: "Extra inkomen" });
  add("input_boolean.mijlpaal_gevierd", "off", {
    friendly_name: "Mijlpaal gevierd",
  });
}

/* ---------------------------------------------------------------------------
 * Bridge mode: fibbers-bridge's bank sensors plus a fake websocket that answers
 * the `fibbers_bridge/bank_*` commands over ~130 made-up transactions. Dates are
 * fixed (today = 20 Dec 2026, pay period 18 Dec 2026 – 25 Jan 2027) so the
 * numbers line up: goal € 20.000 on 25 May 2027, balance € 9.800, € 50 a day.
 * ------------------------------------------------------------------------- */

const BANK_TODAY = "2026-12-20";
const NEXT_PAYDAY = "2027-01-25";
// Paydays: the 25th, a working day earlier over weekends and Whit Monday; in
// December the Friday on or before the 19th.
const PERIOD_STARTS = [
  "2025-11-25",
  "2025-12-19",
  "2026-01-23",
  "2026-02-25",
  "2026-03-25",
  "2026-04-24",
  "2026-05-22",
  "2026-06-25",
  "2026-07-24",
  "2026-08-25",
  "2026-09-25",
  "2026-10-23",
  "2026-11-25",
  "2026-12-18",
];
const SALARY = 4750;
const FIXED = { wonen: 1000, vaste_lasten: 150 };
const FIXED_CATS = Object.keys(FIXED);
const GOAL = { amount: 20000, date: "2027-05-25", balance: 9800, perDay: 50 };
const LAST_SYNC = "2026-12-20T07:45:00+01:00";

const ACCOUNTS = [
  {
    key: "checking_1234",
    name: "Betaalrekening",
    number: "···1234",
    type: "checking",
    balance: 2140.35,
    linked: true,
  },
  {
    key: "checking_5678",
    name: "Huishoudrekening",
    number: "···5678",
    type: "checking",
    balance: 612.8,
    linked: true,
  },
  {
    key: "savings_9012",
    name: "Spaarrekening",
    number: "···9012",
    type: "savings",
    balance: GOAL.balance,
    linked: true,
  },
  {
    key: "savings_3456",
    name: "Spaarrekening",
    number: "···3456",
    type: "savings",
    balance: null,
    linked: false,
  },
];
let savingsGoalAccount = "savings_9012";

const parseIso = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s, n) => {
  const d = parseIso(s);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const daysFrom = (a, b) => Math.round((parseIso(b) - parseIso(a)) / DAY);
const round2 = (n) => Math.round(n * 100) / 100;

// Deterministic "random" (Park–Miller) so every render shows the same history.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const GROCERS = [
  "Versmarkt 1234",
  "Buurtsuper 0042",
  "Buurtsuper 77",
  "Versmarkt Dorp",
];
const RESTAURANTS = [
  "Pizzeria Napoli",
  "Café De Markt",
  "Sushi Zen",
  "Friettent Het Plein",
];
const OUTINGS = ["Bioscoop Dorp", "Pretpark De Draak", "Bowling Strike"];
const UNSORTED = ["Kiosk Station", "Marktkraam 12", "Vereniging De Vlieger"];

function makeTransactions() {
  const rnd = seeded(42);
  const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
  const between = (lo, hi) => round2(lo + rnd() * (hi - lo));
  const two = (n) => String(n).padStart(2, "0");
  const clock = () =>
    `${two(8 + Math.floor(rnd() * 14))}:${two(Math.floor(rnd() * 60))}`;
  const out = [];
  const tx = (date, amount, shop, category, kind = "spend", extra = {}) => {
    if (date > BANK_TODAY) return;
    const acct = ACCOUNTS.find(
      (a) => a.key === (extra.acct || "checking_1234"),
    );
    out.push({
      date,
      time: extra.time === undefined ? clock() : extra.time,
      amount: round2(amount),
      shop,
      name: shop,
      description: extra.description || `Betaling ${shop}`,
      kind,
      // Like the bridge: only spending and refunds carry a category.
      category: kind === "spend" || kind === "refund" ? category : null,
      account: acct.number,
      account_name: acct.name,
      acct: acct.key,
    });
  };

  PERIOD_STARTS.forEach((start, i) => {
    const len = daysFrom(start, PERIOD_STARTS[i + 1] || NEXT_PAYDAY);
    const at = () => addDays(start, Math.floor(rnd() * len));
    tx(start, SALARY, "Acme Robotics BV", "salaris", "salary", {
      time: null,
      description: "Salaris",
    });
    tx(start, -1500, "Spaarrekening", "sparen", "savings", {
      time: "06:05",
      description: "Naar Spaarrekening ···9012",
    });
    tx(
      addDays(start, 1),
      -FIXED.wonen,
      "Woonstichting Dorp",
      "wonen",
      "spend",
      {
        time: "07:30",
        description: "Huur",
      },
    );
    tx(
      addDays(start, 3),
      -FIXED.vaste_lasten,
      "Energie Noord",
      "vaste_lasten",
      "spend",
      {
        time: "07:31",
      },
    );
    if (i === PERIOD_STARTS.length - 1) {
      // The running period, by hand so today's wallet is easy to check.
      tx("2026-12-19", -34.85, "Versmarkt 1234", "boodschappen", "spend", {
        time: "18:42",
      });
      tx("2026-12-20", -6.4, "Bakkerij Korrel", "boodschappen", "spend", {
        time: "09:15",
      });
      tx("2026-12-20", -8.95, "Buurtsuper 77", "boodschappen", "spend", {
        time: "11:03",
        acct: "checking_5678",
      });
      return;
    }
    for (let g = 0; g < 4; g++)
      tx(at(), -between(45, 160), pick(GROCERS), "boodschappen", "spend", {
        acct: g === 3 ? "checking_5678" : "checking_1234",
      });
    tx(at(), -between(25, 85), pick(RESTAURANTS), "eten_buiten");
    tx(at(), -between(20, 60), pick(RESTAURANTS), "eten_buiten");
    tx(at(), -between(60, 90), "Tankstation Noord", "vervoer");
    tx(at(), -between(40, 200), "Webshop Gadget", "winkelen");
    tx(at(), -between(30, 120), pick(OUTINGS), "uitjes");
    if (i % 2 === 0) tx(at(), -between(60, 160), "Modehuis Dorp", "kleding");
    if (i % 3 === 0)
      tx(at(), between(10, 25), "Webshop Gadget", "winkelen", "refund", {
        description: "Terugbetaling",
      });
    if (i % 2) tx(at(), -between(5, 40), pick(UNSORTED), "overig");
    if (i % 4 === 1)
      tx(at(), -100, "Huishoudrekening", "eigen", "own", {
        description: "Naar ···5678",
      });
    if (i % 6 === 2)
      tx(at(), -200, "Spaarrekening ···3456", "sparen", "savings", {
        description: "Naar ···3456",
      });
  });
  return out.sort((a, b) =>
    `${b.date} ${b.time || ""}`.localeCompare(`${a.date} ${a.time || ""}`),
  );
}

const TXS = makeTransactions();

// ---- bank_query --------------------------------------------------------------

const periodIndexOf = (date) =>
  PERIOD_STARTS.reduce((idx, s, i) => (s <= date ? i : idx), -1);
const periodEnd = (i) => PERIOD_STARTS[i + 1] || NEXT_PAYDAY; // exclusive

/** A query range → inclusive { start, end } dates. */
function resolveRange(range = { period: 0 }) {
  if (range.start && range.end) return { start: range.start, end: range.end };
  if (range.days != null)
    return { start: addDays(BANK_TODAY, 1 - range.days), end: BANK_TODAY };
  if (range.months != null) {
    const d = parseIso(BANK_TODAY);
    const first = new Date(d.getFullYear(), d.getMonth() - range.months + 1, 1);
    return { start: isoDay(first), end: BANK_TODAY };
  }
  const i = Math.max(0, PERIOD_STARTS.length - 1 + (range.period || 0));
  // Like the bridge: the running period ends today.
  const running = i === PERIOD_STARTS.length - 1;
  return {
    start: PERIOD_STARTS[i],
    end: running ? BANK_TODAY : addDays(periodEnd(i), -1),
  };
}

const isoMonday = (date) => {
  const d = parseIso(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDay(d);
};
// "Versmarkt 1234" → "Versmarkt", like the bridge's store_brand.
const storeBrand = (shop) =>
  GROCERS.includes(shop) ? shop.replace(/\s+(\d+|Dorp)$/, "") : shop;

const KEY_OF = {
  day: (t) => t.date,
  week: (t) => isoMonday(t.date),
  month: (t) => t.date.slice(0, 7),
  period: (t) => PERIOD_STARTS[periodIndexOf(t.date)] || t.date,
  category: (t) => t.category,
  shop: (t) => t.shop,
  store: (t) => storeBrand(t.shop),
  // The bridge's label: "Betaalrekening ···1234".
  account: (t) => `${t.account_name} ${t.account}`,
  kind: (t) => t.kind,
};

// Spend counts positive and refunds negative; income kinds keep their sign.
const signed = (t) =>
  t.kind === "spend" || t.kind === "refund" ? -t.amount : t.amount;

const matchesAccount = (t, wanted) =>
  wanted.some(
    (a) =>
      a === t.acct || t.account.endsWith(String(a).replace(/\D/g, "") || "-"),
  );

function filterTxs(q) {
  const { start, end } = resolveRange(q.range);
  const kinds = q.kinds || ["spend", "refund"];
  const search = (q.search || "").toLowerCase();
  const text = (t) => `${t.shop} ${t.name} ${t.description}`.toLowerCase();
  return {
    range: { start, end },
    txs: TXS.filter(
      (t) =>
        t.date >= start &&
        t.date <= end &&
        kinds.includes(t.kind) &&
        (!q.categories || q.categories.includes(t.category)) &&
        !(q.exclude_categories || []).includes(t.category) &&
        (!q.accounts || matchesAccount(t, q.accounts)) &&
        (!search || text(t).includes(search)),
    ),
  };
}

function bankQuery(q = {}) {
  const { range, txs } = filterTxs(q);
  const dims = (q.group_by || []).slice(0, 2);
  const groups = new Map();
  txs.forEach((t) => {
    const key = Object.fromEntries(dims.map((d) => [d, KEY_OF[d](t)]));
    const id = JSON.stringify(key);
    const g = groups.get(id) || { key, total: 0, count: 0 };
    g.total += signed(t);
    g.count += 1;
    groups.set(id, g);
  });
  const keyText = (r) => dims.map((d) => r.key[d]).join("\u0000");
  let rows = [...groups.values()].map((r) => ({
    ...r,
    total: round2(r.total),
  }));
  rows.sort((a, b) =>
    q.order === "key"
      ? keyText(a).localeCompare(keyText(b))
      : b.total - a.total,
  );
  if (q.limit) rows = rows.slice(0, q.limit);
  return {
    range,
    total: round2(txs.reduce((a, t) => a + signed(t), 0)),
    count: txs.length,
    rows,
  };
}

// ---- bank_periods ------------------------------------------------------------

const spendy = (t) => t.kind === "spend" || t.kind === "refund";

function periodRow(i) {
  const start = PERIOD_STARTS[i];
  const end = periodEnd(i);
  const days = daysFrom(start, end);
  const elapsed = Math.min(days, daysFrom(start, BANK_TODAY) + 1);
  const txs = TXS.filter((t) => t.date >= start && t.date < end);
  const sum = (f) => round2(txs.filter(f).reduce((a, t) => a + signed(t), 0));
  const categories = {};
  txs.filter(spendy).forEach((t) => {
    categories[t.category] = round2((categories[t.category] || 0) + signed(t));
  });
  const variable = sum((t) => spendy(t) && !FIXED_CATS.includes(t.category));
  return {
    start,
    end,
    days,
    income: sum((t) => t.kind === "salary" || t.kind === "extra_income"),
    fixed: sum((t) => spendy(t) && FIXED_CATS.includes(t.category)),
    variable,
    per_day: round2(variable / elapsed),
    savings_net: -sum((t) => t.kind === "savings"),
    categories,
  };
}

function bankPeriods({ count = 6 } = {}) {
  const n = Math.min(13, Math.max(1, count));
  const last = PERIOD_STARTS.length - 1;
  return {
    periods: Array.from({ length: n }, (_, k) => periodRow(last - n + 1 + k)),
  };
}

// ---- bank_budget -------------------------------------------------------------

/** Predicted paydays (the 25th, earlier over a weekend) from the next one up to `until`. */
function paydaysThrough(until) {
  const out = [];
  const first = parseIso(NEXT_PAYDAY);
  for (let m = 0; m < 120; m++) {
    const p = new Date(first.getFullYear(), first.getMonth() + m, 25);
    while (p.getDay() === 0 || p.getDay() === 6) p.setDate(p.getDate() - 1);
    if (isoDay(p) > until) break;
    out.push(isoDay(p));
  }
  return out;
}

const variableSince = (from) =>
  TXS.filter(
    (t) => t.date >= from && spendy(t) && !FIXED_CATS.includes(t.category),
  ).reduce((a, t) => a + signed(t), 0);

function walletNumbers() {
  const start = PERIOD_STARTS[PERIOD_STARTS.length - 1];
  const days = daysFrom(start, NEXT_PAYDAY);
  const day = daysFrom(start, BANK_TODAY) + 1;
  const daysLeft = days - day + 1;
  const spentToday = TXS.filter(
    (t) => t.date === BANK_TODAY && t.kind === "spend",
  ).reduce((a, t) => a - t.amount, 0);
  const tomorrow =
    (GOAL.perDay * days - variableSince(start)) / Math.max(1, daysLeft - 1);
  const weekStart = isoMonday(BANK_TODAY);
  const weekFrom = weekStart < start ? start : weekStart;
  const weekBudget = GOAL.perDay * (daysFrom(weekFrom, BANK_TODAY) + 1);
  const spentWeek = variableSince(weekFrom);
  return {
    period: {
      start,
      next_payday: NEXT_PAYDAY,
      days,
      day,
      days_left: daysLeft,
      late: false,
      override: false,
      from_salary: true,
    },
    wallet_today: {
      wallet: round2(GOAL.perDay - spentToday),
      daily_budget: GOAL.perDay,
      spent_today: round2(spentToday),
      daily_budget_tomorrow: round2(tomorrow),
      days_left: daysLeft,
    },
    wallet_week: {
      wallet: round2(weekBudget - spentWeek),
      week_budget: weekBudget,
      spent_week: round2(spentWeek),
      week_start: weekStart,
      week_end: addDays(weekStart, 6),
      next_week_budget: round2(tomorrow * 7),
    },
  };
}

/** `bank_budget`, with the goal_amount / goal_date / per_day overrides. */
function bankBudget(o = {}) {
  const amount = o.goal_amount ?? GOAL.amount;
  const date = o.goal_date ?? GOAL.date;
  const paydays = paydaysThrough(date).length;
  const fixed = FIXED.wonen + FIXED.vaste_lasten;
  const daysLeft = Math.max(0, daysFrom(BANK_TODAY, date));
  // What the balance would be on the goal date if nothing variable were spent.
  const base = GOAL.balance + paydays * (SALARY - fixed);
  const projected = (d) => round2(base - d * daysLeft);
  const pace = round2(variableSince(addDays(BANK_TODAY, -27)) / 28);
  const six = bankPeriods({ count: 7 }).periods.slice(0, 6);
  const avg = round2(six.reduce((a, p) => a + p.per_day, 0) / six.length);
  const perDay = o.per_day || [GOAL.perDay, 30, 45, 60];
  return {
    ...walletNumbers(),
    mode: "goal",
    goal: {
      balance: GOAL.balance,
      goal: amount,
      goal_date: date,
      progress_pct: round2((GOAL.balance / amount) * 100),
      needed_per_payday: round2((amount - GOAL.balance) / Math.max(1, paydays)),
      paydays_left: paydays,
      projected_at_current_pace: projected(pace),
      difference: round2(projected(pace) - amount),
      variable_room: round2(base - amount),
      base_at_goal: round2(base),
      days_left: daysLeft,
      pace_per_day: pace,
      avg_per_day_6p: avg,
      daily_budget_at_start: GOAL.perDay,
      income_per_period: SALARY,
      fixed_per_period: fixed,
    },
    what_if: perDay.map((d) => ({
      per_day: d,
      projected: projected(d),
      difference: round2(projected(d) - amount),
    })),
  };
}

// ---- bank_transactions / bank_accounts ---------------------------------------

const publicTx = ({ acct: _acct, ...t }) => t;

const bankTransactions = (q = {}) => ({
  transactions: TXS.filter(
    (t) =>
      (!q.start_date || t.date >= q.start_date) &&
      (!q.end_date || t.date <= q.end_date) &&
      (!q.account || matchesAccount(t, [q.account])),
  )
    .slice(0, q.limit || 50)
    .map(publicTx),
});

const bankAccounts = () => ({
  banks: [
    {
      entry_id: "demo_bank_entry",
      bank: "Voorbeeldbank",
      accounts: ACCOUNTS.map((a) => ({
        ...a,
        currency: a.balance == null ? null : "EUR",
        savings_goal: a.key === savingsGoalAccount,
      })),
      last_sync: LAST_SYNC,
    },
  ],
});

const BANK_WS = {
  bank_query: bankQuery,
  bank_budget: bankBudget,
  bank_periods: bankPeriods,
  bank_transactions: bankTransactions,
  bank_accounts: bankAccounts,
};

/** `hass.services.fibbers_bridge` entries of the bank API (what cards feature-detect). */
export const BANK_SERVICES = Object.fromEntries(
  [...Object.keys(BANK_WS), "bank_set_savings_account", "bank_add_rule"].map(
    (s) => [s, {}],
  ),
);

/**
 * The fake `fibbers_bridge/bank_*` websocket: a promise of the reply, or
 * undefined when `msg` isn't a bank command. Rejects like HA (`{ code, message }`).
 */
export function bankWs(msg) {
  const name = String((msg && msg.type) || "").replace(/^fibbers_bridge\//, "");
  const fn = BANK_WS[name];
  if (!fn) return undefined;
  const { type: _type, entry_id: _entry, ...params } = msg;
  const bad = (params.group_by || []).find((d) => !KEY_OF[d]);
  if (bad || (params.group_by || []).length > 2)
    // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
    return Promise.reject({
      code: "invalid_format",
      message: `group_by: ${bad || "at most two dimensions"}`,
    });
  return Promise.resolve(structuredClone(fn(params)));
}

/** The bank services, changing the fake data the way the bridge would. */
export function bankService(service, data = {}) {
  if (service === "bank_set_savings_account") savingsGoalAccount = data.account;
  if (service === "bank_add_rule" && data.keyword) {
    const kw = String(data.keyword).toLowerCase();
    TXS.forEach((t) => {
      if (t.category === "overig" && t.shop.toLowerCase().includes(kw))
        t.category = data.category;
    });
  }
}

/** fibbers-bridge's bank sensors, matching what the fake websocket returns. */
export function addFinanceBridge(add) {
  const {
    period: p,
    wallet_today: wt,
    wallet_week: ww,
    goal: g,
  } = bankBudget();
  add("sensor.bank_next_payday", NEXT_PAYDAY, {
    friendly_name: "Volgend salaris",
    device_class: "date",
    period_start: p.start,
    period_days: p.days,
    day: p.day,
    days_left: p.days_left,
    employer: "Acme Robotics BV",
    override: false,
    late: false,
    from_salary: true,
  });
  add("sensor.bank_wallet_today", String(wt.wallet), {
    friendly_name: "Vandaag nog te besteden",
    unit_of_measurement: "€",
    daily_budget: wt.daily_budget,
    spent_today: wt.spent_today,
    daily_budget_tomorrow: wt.daily_budget_tomorrow,
    days_left: wt.days_left,
  });
  add("sensor.bank_wallet_week", String(ww.wallet), {
    friendly_name: "Deze week nog te besteden",
    unit_of_measurement: "€",
    week_budget: ww.week_budget,
    spent_week: ww.spent_week,
    week_start: ww.week_start,
    week_end: ww.week_end,
    next_week_budget: ww.next_week_budget,
  });
  add("sensor.bank_savings_goal", String(g.progress_pct), {
    friendly_name: "Spaarrekening",
    unit_of_measurement: "%",
    balance: g.balance,
    goal: g.goal,
    goal_date: g.goal_date,
    needed_per_payday: g.needed_per_payday,
    projected_at_current_pace: g.projected_at_current_pace,
    difference: g.difference,
  });
  add("sensor.voorbeeldbank_last_sync", LAST_SYNC, {
    friendly_name: "Voorbeeldbank laatste synchronisatie",
    device_class: "timestamp",
  });
}
