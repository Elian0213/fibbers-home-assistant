/* The invented household of household.json as Home Assistant and
 * fibbers-bridge would give it: the sensors, and a fake bridge that answers
 * the websocket commands. Today is Monday 3 March 2031. */
import data from "./household.json";
import { makeHass } from "./hass.js";
import { previewLanguage } from "./story.js";

const MINUTE = 60_000;
const cents = (n) => Math.round(n * 100) / 100;
const minutesAgo = (n) => new Date(Date.now() - n * MINUTE).toISOString();
const slug = (name) => name.toLowerCase().replace(/ /g, "_");
const addDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const DUTCH = {
  Groceries: "Boodschappen",
  Rent: "Huur",
  Utilities: "Energie en water",
  Shopping: "Winkelen",
  Transport: "Vervoer",
  "Eating out": "Uit eten",
  Hobbies: "Hobby's",
  Other: "Overig",
  Joint: "Gezamenlijk",
};
const TRANSLATED = [
  "label",
  "category_label",
  "account",
  "owner",
  "friendly_name",
];

const translated = (name) =>
  previewLanguage() === "nl" ? (DUTCH[name] ?? name) : name;

/** A copy with the categories and accounts named in the household's language. */
export const named = (value) =>
  JSON.parse(JSON.stringify(value), (key, v) =>
    TRANSLATED.includes(key) ? translated(v) : v,
  );

// ---- the day budget -------------------------------------------------------

const line = (key, section, done, expected = 0, rest = {}) => ({
  key,
  section,
  person: null,
  name: null,
  amount: cents(done + expected),
  done,
  expected,
  done_on: null,
  expected_on: null,
  late: false,
  ...rest,
});

const allowance = (person, rest) =>
  line(
    "allowance",
    "in",
    rest.done_on ? data.income.allowDone : 0,
    rest.expected_on ? data.income.allowDue : 0,
    { person, name: "zorgtoeslag", ...rest },
  );

const EVEN = [{ start: data.today, end: data.end, days: 18, per_day: 42.05 }];
const STEPPED = [
  {
    start: data.today,
    end: "2031-03-06",
    days: 4,
    per_day: 32.25,
    income: { date: data.moveOn, person: "Robin" },
  },
  { start: data.moveOn, end: data.end, days: 14, per_day: 44.85 },
];

/** The sum behind the budget; `spent` and `parts` make the window's states. */
function calculation({ spent = data.spent, parts = EVEN } = {}) {
  const totalOut = cents(-(data.totalOut - data.spent + spent));
  return {
    since: data.start,
    until: data.end,
    days: data.days,
    next_payday: { date: data.payday, person: "Sam" },
    lines: [
      line("salary", "in", data.income.sam, 0, {
        person: "Sam",
        done_on: "2031-02-21",
      }),
      line("salary", "in", data.income.robin, 0, {
        person: "Robin",
        done_on: "2031-02-28",
      }),
      allowance("Sam", { done_on: "2031-02-21" }),
      allowance("Robin", { expected_on: data.moveOn }),
      line("other_income", "in", data.income.other, 0, {
        done_on: "2031-02-26",
      }),
      line("opening", "in", data.income.opening, 0, { done_on: data.start }),
      line("rent", "out", 0, -data.rent, { expected_on: "2031-03-07" }),
      line("fixed_costs", "out", -data.paidTotal, -data.fixedDue, {
        done_on: "2031-02-28",
        expected_on: "2031-03-01",
        late: true,
      }),
      line("savings", "out", -data.savingsDone, -data.savingsDue, {
        done_on: "2031-02-26",
        expected_on: data.moveOn,
      }),
      line("spent", "out", -spent, 0, { done_on: "2031-03-02" }),
      line("own_accounts", "out", -data.pots, 0, { done_on: "2031-02-25" }),
    ],
    total_in: data.totalIn,
    total_out: totalOut,
    remaining: cents(data.totalIn + totalOut),
    parts: parts.map((p) => ({ income: null, ...p })),
  };
}

const income = (person, kind, next, amount) => ({
  person,
  kind,
  name: kind === "allowance" ? "zorgtoeslag" : null,
  next_date: next,
  amount,
  late: false,
  expected: true,
});

const bills = data.bills.map((b) => ({
  name: b.name,
  owner: b.owner,
  due_date: b.date,
  amount: b.amount,
  status: b.status,
  paid_on: b.status === "paid" ? b.date : null,
  days_late: b.days ?? 0,
  rent: b.group === "rent",
  group: b.group ?? null,
}));

const total = (status) => {
  const found = bills.filter((b) => b.status === status);
  return {
    count: found.length,
    total: cents(found.reduce((sum, b) => sum + b.amount, 0)),
  };
};

const PERIOD_DAYS = 28;
/** The full days since payday, 21 February. */
const FULL_DAYS = 10;

/** How it goes since payday: `spent` in all, `days` the last seven. */
function insights({ spent, left, days }) {
  const perDay = cents((left + spent) / PERIOD_DAYS);
  const planned = cents(perDay * FULL_DAYS);
  const within = days.map((d) => Math.round(d.spent) <= Math.round(perDay));
  const streak = days.length - 1 - within.lastIndexOf(false);
  const lessThanUsual = cents(data.usual - spent / FULL_DAYS);
  const good = [
    lessThanUsual >= data.usual / 10 && {
      kind: "less_per_day",
      params: {
        amount: -lessThanUsual,
        per_day: cents(spent / FULL_DAYS),
        usual: data.usual,
      },
      opens: "progress",
    },
    planned >= spent &&
      streak >= 3 && {
        kind: "streak",
        params: { count: streak },
        opens: "progress",
      },
  ];
  return {
    per_day: data.usual,
    plan: {
      per_day: perDay,
      days: FULL_DAYS,
      planned,
      spent,
      difference: cents(planned - spent),
    },
    days: days.map((d, i) => ({ ...d, known: true, within: within[i] })),
    streak,
    good: good.filter(Boolean),
    watch: [
      {
        kind: "late",
        params: { name: "Blinkfone", days: 2, amount: 24 },
        opens: "bills",
      },
      { kind: "questions", params: { count: 3 }, opens: "accounts" },
    ],
  };
}

/** How long `left` lasts at the usual pace, and whether that is far too short. */
const atUsual = (left) => {
  const days = Math.floor(left / data.usual);
  return {
    usual_per_day: data.usual,
    lasts_until: days > 0 ? addDays(data.today, days - 1) : null,
    below_usual: left / data.days < 0.6 * data.usual,
  };
};

/**
 * `sensor.household_day_budget`. `budget` and `spent` are today's, `week`
 * the budgets of the next seven days and `last7` what the last seven cost;
 * `sum` is for `calculation`.
 */
export function dayBudget({
  budget = data.perDay,
  spent = 0,
  week = Array(7).fill(data.perDay),
  tomorrow = data.perDay,
  last7 = data.last7,
  sum = {},
} = {}) {
  const left = cents(budget - spent);
  const behind = calculation(sum);
  const free = behind.remaining;
  const { date: yesterday, spent: spentYesterday } = last7.at(-1);
  return [
    String(left),
    {
      currency: "EUR",
      today: { date: data.today, budget, spent, left, holiday: null },
      reported_until: yesterday,
      yesterday: {
        date: yesterday,
        spent: spentYesterday,
        // What was left that morning, over one day more.
        budget: cents(Math.max(0, free + spentYesterday) / (data.days + 1)),
      },
      week_from_tomorrow: {
        start: addDays(data.today, 1),
        end: addDays(data.today, 7),
        days: week.map((amount, i) => ({
          date: addDays(data.today, i + 1),
          budget: amount,
          note_key: "normal",
          note_params: {},
          holiday: i === 5 ? "Harbour Day" : null,
        })),
      },
      period: {
        start: data.start,
        end: data.end,
        day_index: FULL_DAYS + 1,
        days_total: PERIOD_DAYS,
      },
      next_income: { date: data.moveOn, person: "Robin", amount: 87 },
      incomes: [
        income("Robin", "allowance", data.moveOn, data.income.allowDue),
        income("Sam", "salary", data.payday, data.income.sam),
        income("Sam", "allowance", data.payday, data.income.allowDone),
        income("Robin", "salary", "2031-03-28", data.income.robin),
      ],
      explanation_key: spent > budget ? "over_budget" : "until_period_end",
      explanation_params: {
        per_day: budget,
        days: data.days,
        date: data.end,
        over: cents(spent - budget),
        per_day_from_tomorrow: tomorrow,
      },
      period_flow: {
        until: data.end,
        days: data.days,
        bills: data.billsTotal,
        to_savings: data.savingsDue,
        free: cents(free - spent),
      },
      next_period: {
        start: data.next.start,
        days: data.next.days,
        income: data.next.income,
        bills: data.next.bills,
        to_savings: data.next.savings,
        free: data.next.free,
        per_day: cents(data.next.free / data.next.days),
      },
      calculation: behind,
      ...atUsual(free),
      saving: {
        amount: data.savingsDue,
        calculated: data.savingsDue,
        chosen: false,
        most: data.max,
        shortfall: 0,
        saved: data.savingsDone,
        date: data.moveOn,
        per_payday: data.goal.per,
        paydays_left: data.goal.count,
        goal_date: data.goal.date,
        number: "number.household_save_this_period",
        reset: "button.household_use_the_calculated_amount",
      },
      income_check: null,
      insights: insights({
        spent: sum.spent ?? data.spent,
        left: free,
        days: last7,
      }),
      fixed_costs_due: bills,
      fixed_costs_summary: {
        paid: total("paid"),
        open: total("open"),
        late: total("late"),
        to_keep: data.billsTotal,
      },
    },
  ];
}

/** What is paid and not booked: `{ Joint: 37 }`, `today` of it spent today. */
export const unbooked = (amounts, today = 0) => ({
  total: cents(Object.values(amounts).reduce((a, b) => a + b, 0)),
  today,
  accounts: Object.entries(amounts).map(([account, amount]) => ({
    account,
    amount,
    entity: `sensor.examplebank_${slug(account)}_balance`,
  })),
});

/** The states the today and why screens show. */
export const DAYS = {
  spent: dayBudget({ spent: 16.2 }),
  over: dayBudget({ spent: 57, tomorrow: cents((data.left - 57) / 17) }),
  stepped: dayBudget({
    budget: 32.9,
    spent: 11,
    week: [32.9, 32.9, 32.9, 96, 96, 96, 96],
    sum: {
      parts: [
        { ...STEPPED[0], per_day: 32.9 },
        { ...STEPPED[1], per_day: 96 },
      ],
    },
  }),
  parts: dayBudget({ budget: 32.25, sum: { parts: STEPPED } }),
  none: dayBudget({
    budget: 0,
    sum: { spent: 1769.06, parts: [{ ...EVEN[0], per_day: 0 }] },
  }),
  under: dayBudget({
    budget: 66.94,
    week: Array(7).fill(66.94),
    last7: data.last7.map((d, i) => ({
      ...d,
      spent: [40, 55, 62, 35, 48, 51, 20][i],
    })),
    sum: { spent: 480, parts: [{ ...EVEN[0], per_day: 66.94 }] },
  }),
};

// ---- savings and the banks --------------------------------------------------

const PAYDAYS = [
  "2031-03-21",
  "2031-04-21",
  "2031-05-21",
  "2031-06-20",
  "2031-07-21",
  "2031-08-21",
  "2031-09-19",
];

const plan = () => {
  let after = data.goal.saved;
  const move = (date, amount) => {
    after += amount;
    return { date, amount, done: false, after };
  };
  return [
    { date: "2031-02-26", amount: data.savingsDone, done: true, after },
    move(data.moveOn, data.savingsDue),
    ...PAYDAYS.map((date) => ({
      ...move(date, data.goal.per),
      chosen: false,
      short: 0,
    })),
  ];
};

// Ten euros a day more is 2,110 less after 211 days.
const whatIf = (perDay) => {
  const projected = cents(data.whatif.end - (perDay - data.whatif.per) * 211);
  return {
    per_day: perDay,
    projected,
    difference: cents(projected - data.goal.amount),
  };
};

const goalPerDay = data.whatif.per + (data.whatif.end - data.goal.amount) / 211;

// Sam is paid on the 21st, or on the Friday before a weekend.
const PERIODS = [
  ["2030-06-21", "2030-07-18"],
  ["2030-07-19", "2030-08-20"],
  ["2030-08-21", "2030-09-19"],
  ["2030-09-20", "2030-10-20"],
  ["2030-10-21", "2030-11-20"],
  ["2030-11-21", "2030-12-19"],
  ["2030-12-20", "2031-01-20"],
  ["2031-01-21", "2031-02-20"],
  ["2031-02-21", data.today],
];

/** The bridge's `outlook.habits`: what was `saved` in the last pay periods. */
export const habits = (saved, { average, reachedOn, made, of }) => ({
  per_payday: average,
  reached_on: reachedOn,
  made,
  of,
  periods: PERIODS.slice(-saved.length).map(([start, end], i, all) => ({
    start,
    end,
    saved: saved[i],
    partial: i === all.length - 1,
  })),
});

const outlook = {
  status: "almost",
  max_per_day: Math.floor(goalPerDay),
  keep_to: whatIf(
    Math.min(Math.floor(goalPerDay), dayBudget()[1].today.budget),
  ),
  pace: { ...whatIf(cents(data.spent / FULL_DAYS)), since: "payday" },
  usual: whatIf(data.usual),
  plan: {
    per_day: cents(goalPerDay),
    projected: data.goal.amount,
    difference: 0,
  },
  habits: habits(data.savedLine.v.slice(-10, -1), {
    average: 287.5,
    reachedOn: "2032-06-21",
    made: 1,
    of: 9,
  }),
};

const toSavings = ({ date, amount }) => ({
  date,
  amount,
  to: "savings",
  account: null,
  entity: null,
});

/** What the bridge says to move: the plan, and the joint account that runs short. */
export const NEXT_MOVES = [
  toSavings(plan()[1]),
  {
    date: "2031-03-16",
    amount: 10,
    to: "account",
    account: "Joint",
    entity: "sensor.examplebank_joint_balance",
  },
  ...plan().slice(2, 4).map(toSavings),
];

const savings = [
  String(data.goal.saved),
  {
    goal: data.goal.amount,
    goal_date: data.goal.date,
    progress_pct: 62.1,
    needed_this_period: data.savingsDue,
    needed_per_payday: data.goal.per,
    next_payday_amount: data.goal.per,
    share_per_payday: data.goal.per,
    plan_end: data.goal.amount,
    plan_short: 0,
    unplaced: [],
    paydays_left: data.goal.count,
    paydays_remaining: PAYDAYS.map((date) => ({ date, person: "Sam" })),
    projected_at_goal_date: data.goal.amount - data.goal.short,
    shortfall: data.goal.short,
    plan: plan(),
    months: data.months.map((month, i) => ({
      month,
      in: data.savedIn[i],
      out: data.savedOut[i],
      times_out: data.savedOut[i] ? 1 : 0,
    })),
    outlook,
    moves: NEXT_MOVES,
    balance_source: "bank",
  },
];

// ---- money set aside for the rent ------------------------------------------

/** What Buffer has, what it covers and what a day gets, as the bridge says it. */
const SET_ASIDE = {
  all: { moved: 845, covered: 845, perDay: 42.05, parts: [422.5, 422.5] },
  part: { moved: 500, covered: 500, perDay: 42.05, parts: [422.5, 77.5] },
  more: { moved: 1000, covered: 845, perDay: 33.44, parts: [422.5, 422.5] },
};

const toJoint = (date, amount, from) => ({
  date,
  amount,
  to: "account",
  account: "Joint",
  from,
  entity: "sensor.examplebank_joint_balance",
});

/**
 * The two sensors with money for the rent in a savings account set aside for
 * it: `all` of the rent, a `part`, or `more` than the rent.
 */
export function setAside(name) {
  const { moved, covered, perDay, parts } = SET_ASIDE[name];
  const [state, attrs] = dayBudget({
    budget: perDay,
    week: Array(7).fill(perDay),
    sum: { parts: [{ ...EVEN[0], per_day: perDay }] },
  });
  const { calculation: sum } = attrs;
  const change = covered - moved;
  const lines = [...sum.lines];
  lines.splice(lines.findIndex((l) => l.key === "fixed_costs") + 1, 0, {
    ...line("set_aside", "out", -moved, covered, {
      name: "Buffer",
      done_on: "2031-02-27",
      expected_on: "2031-03-07",
    }),
    for: "rent",
  });
  const group = { group_amount: covered, group_all: covered === data.rent };
  let part = 0;
  const due = attrs.fixed_costs_due.map((b) => {
    if (!b.rent) return { ...b, set_aside: null };
    const amount = parts[part];
    part += 1;
    return {
      ...b,
      set_aside: {
        account: "Buffer",
        amount,
        all: amount === b.amount,
        ...group,
        group_count: 2,
      },
    };
  });
  const [toSave, short, ...later] = NEXT_MOVES;
  const back = toJoint("2031-03-06", covered, "Buffer");
  return {
    "sensor.household_day_budget": [
      state,
      {
        ...attrs,
        fixed_costs_due: due,
        calculation: {
          ...sum,
          lines,
          total_out: cents(sum.total_out + change),
          remaining: cents(sum.remaining + change),
        },
      },
    ],
    "sensor.household_savings": [
      savings[0],
      {
        ...savings[1],
        moves:
          name === "more"
            ? [back, toJoint("2031-03-06", 160, null), toSave, later[0]]
            : [back, toSave, short, later[0]],
      },
    ],
  };
}

/** The last sync of one of the two connections to Example Bank. */
export const sync = (person, used, minutes, error = null) => [
  minutesAgo(minutes),
  {
    bank: "Example Bank",
    person,
    reads_used: used,
    reads_per_day: 4,
    last_error: error,
  },
];

const LABELS = Object.fromEntries(data.cats.map((c) => [c.name, slug(c.name)]));

// What the bank gives a day and time for: paid with a card, or a refund on it.
const byCard = ({ kind, cat }) =>
  kind === "reimbursement" ||
  (kind === "expense" && !["Rent", "Utilities"].includes(cat));

// Later in the list is earlier on the day.
const clock = (i) => {
  const minutes = 21 * 60 + 38 - (i % 24) * 37;
  return [Math.floor(minutes / 60), minutes % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};

/** The bank books a card payment a day later, unless `booked` says when. */
const payment = (p, i) => ({
  id: `${p.d}-${i}`,
  date: p.d,
  time: byCard(p) ? clock(i) : null,
  booked: p.booked ?? (byCard(p) ? addDays(p.d, 1) : p.d),
  amount: p.amt,
  currency: "EUR",
  title: p.title,
  counterparty: p.title,
  description: "",
  note: null,
  category: LABELS[p.cat] ?? null,
  category_label: p.cat,
  category_source: p.cat ? "rule" : null,
  kind: p.kind,
  transfer_account: p.kind === "transfer" ? "Trip pot" : null,
  account: p.acc,
});

const LATEST = data.latest.map(payment);

const SENSORS = () => ({
  "sensor.household_day_budget": dayBudget(),
  "sensor.household_savings": savings,
  "sensor.household_money_health": [
    "almost",
    {
      signals: [],
      advice: [
        {
          key: "save_this_period",
          params: { amount: data.savingsDue, date: data.moveOn },
        },
      ],
    },
  ],
  ...Object.fromEntries(
    data.accounts.map(([name, balance, type]) => [
      `sensor.examplebank_${slug(name)}_balance`,
      [
        String(balance),
        {
          friendly_name: name,
          account_type: type,
          recent_transactions: LATEST.filter((tx) => tx.account === name),
        },
      ],
    ]),
  ),
  "sensor.examplebank_sam_last_sync": sync("Sam", 2, 38),
  "sensor.examplebank_robin_last_sync": sync("Robin", 1, 120),
  "number.household_save_this_period": [String(data.savingsDue), {}],
});

export const ACCOUNTS = data.accounts.map(([name]) => ({
  // Read when a story renders, in its language.
  get name() {
    return translated(name);
  },
  entity: `sensor.examplebank_${slug(name)}_balance`,
}));

// ---- payments ---------------------------------------------------------------

// The first weeks of February, which only show after "Load 25 more".
const EARLIER = Array.from({ length: 18 }, (_, i) => ({
  d: addDays("2031-02-18", -i),
  title: i % 2 ? "Daily Basket" : "Metro Card",
  cat: i % 2 ? "Groceries" : "Transport",
  acc: i % 2 ? "Joint" : "Sam",
  amt: i % 2 ? -20 : -10,
  kind: "expense",
}));
const MONTH = [...data.pay, ...EARLIER].map(payment);

const MOVES = [
  ["2031-02-26", 1000],
  ["2031-01-26", 250],
  ["2030-12-27", -200],
  ["2030-12-26", 650],
  ["2030-11-26", 500],
  ["2030-10-26", 300],
  ["2030-09-26", 400],
].map(([date, amount], i) => ({
  ...payment(
    {
      d: date,
      title: amount > 0 ? "To Trip pot" : "From Trip pot",
      cat: null,
      acc: "Joint",
      amt: -amount,
      kind: "transfer",
    },
    i,
  ),
  id: `move-${i}`,
}));

const RAINY = { id: "q1", name: "Rainy Fund", total: 240, count: 4 };

/** What the bridge asks; only shops with 25 euros or more. */
export const QUESTIONS = [
  { ...RAINY, kind: "own_account" },
  ...data.ask
    .filter(([, sum]) => sum >= 25)
    .map(([name, sum, count], i) => ({
      id: `shop-${i}`,
      kind: "category",
      name,
      total: sum,
      count,
    })),
];

/** Questions that need a payment the household doesn't have by itself. */
export const SALARY_QUESTION = {
  id: "salary",
  kind: "salary",
  name: "Northwind Ltd",
  person: "Robin",
  date: "2031-02-28",
  total: 1960,
  count: 1,
};
export const ONE_OFF_QUESTION = {
  id: "one-off",
  kind: "one_off",
  name: "Sofa Shop",
  date: "2031-02-27",
  total: 500,
  count: 1,
  usual: 40,
};

const ASKED_ABOUT = {
  salary: { kind: "income", sign: 1 },
  own_account: { kind: "transfer", sign: -1 },
  one_off: { kind: "expense", sign: -1, cat: "Shopping" },
  category: { kind: "expense", sign: -1, cat: "Other" },
};

/** The payments behind a question, equal ones twenty days apart. */
const paymentsBehind = (id) => {
  const q = [...QUESTIONS, SALARY_QUESTION, ONE_OFF_QUESTION].find(
    (question) => question.id === id,
  );
  const { kind, sign, cat = null } = ASKED_ABOUT[q.kind];
  return Array.from({ length: q.count }, (_, i) =>
    payment(
      {
        d: addDays(q.date ?? "2031-02-25", -20 * i),
        title: q.name,
        cat,
        acc: "Joint",
        amt: cents((sign * q.total) / q.count),
        kind,
      },
      i,
    ),
  );
};

const matches = (tx, { search, category, kind }) => {
  const q = (search ?? "").toLowerCase();
  return (
    (!category || tx.category === category) &&
    (!kind || tx.kind === kind) &&
    [tx.title, tx.category_label ?? "", Math.abs(tx.amount).toFixed(2)].some(
      (text) => text.toLowerCase().includes(q),
    )
  );
};

function bankTransactions(q) {
  let rows = [...LATEST.filter((tx) => tx.date > "2031-02-28"), ...MONTH];
  if (q.question) rows = paymentsBehind(q.question);
  else if (q.kind === "transfer") rows = MOVES;
  return {
    transactions: rows.filter(
      (tx) =>
        (!q.start_date || tx.date >= q.start_date) &&
        (!q.end_date || tx.date <= q.end_date) &&
        matches(tx, q),
    ),
    has_more: false,
  };
}

function transactions(q) {
  const name = data.accounts.find(([n]) =>
    q.entity_id.includes(`_${slug(n)}_`),
  )?.[0];
  // Joint's own page goes back further, to every transfer to savings;
  // Robin's stops at the last day of February.
  const own = {
    Joint: [...LATEST.filter((tx) => tx.account === "Joint"), ...MOVES],
    Sam: LATEST.filter((tx) => tx.account === "Sam"),
    Robin: data.robin.map(payment),
  };
  const rows = q.kind && name !== "Joint" ? [] : (own[name] ?? []);
  return {
    transactions: rows.filter((tx) => matches(tx, q)),
    // Every transfer is there; other payments go back further at the bank.
    has_more: !q.kind,
  };
}

// ---- past days --------------------------------------------------------------

/** The first day with payments: in the view five steps back. */
const FIRST_DAY = "2031-01-28";

const OLDER = [41, 0, 87.2, 133, 22, 58.4, 36];
const SPLIT = [
  ["Fresh Corner", "Groceries"],
  ["Noodle Bar", "Eating out"],
  ["Metro Card", "Transport"],
];

/** A day as `days` has it. `amounts` per category, `open` isn't booked yet. */
export function pastDay(
  date,
  amounts,
  { budget = 45, complete = true, open = 0 } = {},
) {
  const spent = cents(Object.values(amounts).reduce((a, b) => a + b, 0) + open);
  return {
    date,
    spent,
    complete,
    budget,
    budget_source: budget ? "plan" : null,
    within: complete && budget ? Math.round(spent) <= Math.round(budget) : null,
    categories: Object.entries(amounts)
      .map(([label, amount]) => ({ category: slug(label), label, amount }))
      .sort((a, b) => b.amount - a.amount),
    unbooked: open,
  };
}

const spentOn = (date) => {
  const known = data.last7.find((d) => d.date === date);
  if (known) return known.spent;
  const day = Date.parse(`${date}T00:00:00Z`) / 86_400_000;
  return OLDER[day % OLDER.length];
};

function usualDay(date) {
  const spent = spentOn(date);
  const first = spent < 45 ? spent : cents(spent * 0.6);
  const [a, b] = [Number(date.slice(9)) % 3, (Number(date.slice(9)) + 1) % 3];
  const amounts = [
    [SPLIT[a][1], first],
    [SPLIT[b][1], cents(spent - first)],
  ].filter(([, amount]) => amount);
  return pastDay(date, Object.fromEntries(amounts), {
    budget: date < data.start ? 45 : dayBudget()[1].insights.plan.per_day,
  });
}

/** The payments behind a day's categories. */
const behind = (d) =>
  d.categories.map(({ label, amount }, i) => ({
    ...payment(
      {
        d: d.date,
        title: SPLIT.find(([, cat]) => cat === label)?.[0] ?? label,
        cat: label,
        acc: "Joint",
        amt: -amount,
        kind: "expense",
      },
      i,
    ),
    time: `1${8 - i}:42`,
  }));

/** `days`, with some days of its own: `{ "2031-03-02": pastDay(…) }`. */
export const pastDays =
  (own = {}, { first = FIRST_DAY, fixed = [] } = {}) =>
  ({ start, end }) => {
    const days = [];
    for (let d = start; d <= end; d = addDays(d, 1))
      if (d >= first) days.push(own[d] ?? usualDay(d));
    return {
      days,
      first_day: first,
      currency: "EUR",
      ...(start === end && days.length
        ? { payments: behind(days[0]), fixed_costs: fixed }
        : {}),
    };
  };

// ---- the spending table -----------------------------------------------------

const monthEnd = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

const tableLine = ({ v, flags, usual }, from) => ({
  values: v.slice(from),
  flags: flags.slice(from),
  average: usual,
  total: cents(v.slice(from, -1).reduce((a, b) => a + b, 0)),
  total_with_partial: cents(v.slice(from).reduce((a, b) => a + b, 0)),
});

function spendingTable(q) {
  const from = data.months.length - (q.periods ?? q.months ?? 6);
  const months = data.months.slice(from);
  const lines = {
    income: data.cameIn.v.slice(from),
    reimbursed: data.paidBack.slice(from),
    spent: data.total.v.slice(from).map((n) => -n),
    savings: data.savedLine.v.slice(from).map((n) => -n),
    other_pots: data.toPots.slice(from).map((n) => -n),
  };
  return {
    basis: q.periods ? "period" : "month",
    columns: months.map((ym, i) => ({
      key: ym,
      start: `${ym}-01`,
      end: i === months.length - 1 ? data.today : monthEnd(ym),
      partial: i === months.length - 1,
    })),
    rows: data.cats.map((c) => ({
      category: slug(c.name),
      label: c.name,
      icon: "mdi:tag",
      ...tableLine(c, from),
    })),
    total: tableLine(data.total, from),
    income: tableLine(data.cameIn, from),
    savings: {
      ...tableLine(data.savedLine, from),
      in: data.savedIn.slice(from),
      out: data.savedOut.slice(from),
    },
    reimbursed: { values: lines.reimbursed },
    other_pots: { values: data.toPots.slice(from) },
    left: {
      values: months.map((_, i) =>
        cents(Object.values(lines).reduce((sum, values) => sum + values[i], 0)),
      ),
      lines,
    },
    threshold: { pct: 25, min: 10 },
  };
}

// ---- what an amount would do ------------------------------------------------

const outcome = (rest) => ({
  left_to_spend: data.left,
  left_today: data.perDay,
  shortfall: 0,
  per_day: data.perDay,
  parts: [],
  saved: data.savingsDone,
  to_save: data.savingsDue,
  save_on: data.moveOn,
  per_payday: data.goal.per,
  share_per_payday: data.goal.per,
  from_savings: null,
  ...rest,
});

const toGoal = data.goal.amount - data.goal.saved;

function spendOutcome(amount) {
  const left = cents(data.left - amount);
  const short = Math.max(0, -left);
  // What fits in today's budget changes nothing after today.
  const perDay =
    amount <= data.perDay
      ? data.perDay
      : cents(Math.max(0, left) / (data.days - 1));
  return outcome({
    left_to_spend: left,
    left_today: cents(Math.max(0, data.perDay - amount)),
    shortfall: short,
    per_day: perDay,
    parts: [
      {
        start: addDays(data.today, 1),
        end: data.end,
        days: data.days - 1,
        per_day: perDay,
      },
    ],
    from_savings: short
      ? {
          amount: short,
          per_payday: cents(data.goal.per + short / data.goal.count),
        }
      : null,
  });
}

function saveOutcome(amount) {
  const free = cents(data.max - amount);
  const perDay = cents(Math.max(0, free) / data.days);
  return outcome({
    left_to_spend: free,
    left_today: perDay,
    shortfall: Math.max(0, -free),
    per_day: perDay,
    parts: [
      { start: data.today, end: data.end, days: data.days, per_day: perDay },
    ],
    to_save: amount,
    per_payday: cents((toGoal - amount) / data.goal.count),
    share_per_payday: cents((toGoal - amount) / data.goal.count),
  });
}

// A later payday: the others share what it leaves.
const paydayPreview = (save) => {
  const { count, date, amount: goal } = data.goal;
  const even = cents((toGoal - data.savingsDue) / count);
  const has = 2559.1; // after the fixed costs of a normal period
  const ends = (amount, chosen) => {
    const rest = toGoal - data.savingsDue - amount;
    return {
      amount,
      chosen,
      short: cents(Math.max(0, amount - has)),
      per_day: cents(Math.max(0, has - amount) / 31),
      share_per_payday: cents(Math.max(0, rest) / (count - 1)),
      plan_end: goal + Math.max(0, -rest),
      plan_short: 0,
    };
  };
  return {
    before: ends(even, false),
    after: ends(save, save !== even),
    period: { start: data.payday, end: "2031-04-20", days: 31 },
    calculated: even,
    most: has,
    paydays_left: count,
    goal_date: date,
  };
};

const periodPreview = ({ spend, save }) => ({
  before: outcome(),
  after: spend == null ? saveOutcome(save) : spendOutcome(spend),
  period: { until: data.end, payday: data.payday, days: data.days },
  bills: data.billsTotal,
  usual_per_day: data.usual,
  calculated: data.savingsDue,
  most: data.max,
  paydays_left: data.goal.count,
  goal_date: data.goal.date,
});

// ---- the bridge -------------------------------------------------------------

const shopRows = (rows) => ({
  range: { start: "2031-02-01", end: "2031-02-28" },
  total: cents(rows.reduce((sum, r) => sum + r.total, 0)),
  count: rows.reduce((sum, r) => sum + r.count, 0),
  rows,
});

const bankQuery = (q) =>
  shopRows(
    q.categories?.includes("overig")
      ? data.ask.map(([shop, sum, count]) => ({
          key: { shop },
          total: sum,
          count,
        }))
      : data.shops.map(([shop, count, sum]) => ({
          key: { shop },
          total: sum,
          count,
        })),
  );

const COMMANDS = {
  days: pastDays(),
  spending_table: spendingTable,
  bank_transactions: bankTransactions,
  transactions,
  bank_query: bankQuery,
  bank_preview: (request) =>
    request.payday ? paydayPreview(request.save) : periodPreview(request),
  set_payday_amount: (request) => ({ amount: null, ...request }),
  questions: () => ({ questions: QUESTIONS }),
  answer_question: ({ question, yes }) => ({ question, yes }),
  categories: () => ({
    categories: data.cats.map((c, order) => ({
      key: slug(c.name),
      label: c.name,
      icon: "mdi:tag",
      order,
      builtin: true,
    })),
  }),
  savings_accounts: () => ({
    accounts: [
      {
        id: "trip-pot",
        name: "Trip pot",
        number: "",
        linked: false,
        renamed: true,
      },
    ],
  }),
  bank_accounts: () => ({
    banks: [
      {
        entry_id: "examplebank",
        bank: "Example Bank",
        accounts: [
          {
            key: "trip-pot",
            name: "Trip pot",
            linked: false,
            savings_goal: true,
          },
        ],
        last_sync: null,
      },
    ],
  }),
  bank_refresh: () => ({ results: [] }),
  set_category: ({ transaction_id: id, category }) => ({ id, category }),
};

const answer = async ({ type, ...params }) => {
  const command = COMMANDS[type.replace("fibbers_bridge/", "")];
  if (!command) throw new Error(`no fake answer for ${type}`);
  return named(command(params));
};

/**
 * `send` of a bridge that answers some commands otherwise:
 * `{ command: (params, usual answer) => answer }`.
 */
export const answering =
  (changes) =>
  async ({ type, ...params }) => {
    const command = type.replace("fibbers_bridge/", "");
    const change = changes[command];
    // A newer command has no usual answer.
    const usual =
      command in COMMANDS || !change
        ? await answer({ type, ...params })
        : undefined;
    return change ? change(params, usual) : usual;
  };

/** A command that never answers. */
export const never = () => new Promise(() => {});

/** A command only an admin may send, sent by someone else. */
export const refused = async () => {
  // eslint-disable-next-line no-throw-literal -- Home Assistant rejects with a plain object
  throw { code: "unauthorized", message: "Unauthorized" };
};

const bankKey = (id) => {
  if (id.endsWith("_last_sync")) return "last_sync";
  return id.endsWith("_access_ends") ? "valid_until" : "balance";
};
const registry = (id) => ({
  entity_id: id,
  platform: "fibbers_bridge",
  translation_key: bankKey(id),
  device_id: id.includes("robin") ? "examplebank-robin" : "examplebank-sam",
});

/** The bank of one person asks for an approval: access ends in `days`, or ended. */
export const approval = (person, days) => {
  const id = `sensor.examplebank_${person.toLowerCase()}`;
  const [read, attributes] = sync(person, 0, days < 0 ? -days * 1440 : 38);
  return {
    [`${id}_last_sync`]: [read, { ...attributes, needs_approval: true }],
    [`${id}_access_ends`]: [minutesAgo(-days * 1440), {}],
  };
};

/**
 * A hass with the household. `patch` replaces sensors, `send` the bridge's
 * answers; `services: {}` is a home without the bridge.
 */
export function householdHass(patch = {}, { send = answer, services } = {}) {
  const hass = makeHass();
  const sensors = { ...SENSORS(), ...patch };
  const banks = Object.keys(sensors).filter((id) =>
    id.startsWith("sensor.examplebank_"),
  );
  return {
    ...hass,
    states: Object.fromEntries(
      Object.entries(sensors).map(([id, [state, attributes]]) => [
        id,
        {
          entity_id: id,
          state,
          attributes: named(attributes),
          last_changed: "",
          last_updated: "",
        },
      ]),
    ),
    entities: Object.fromEntries(banks.map((id) => [id, registry(id)])),
    devices: {
      "examplebank-sam": { name: "Example Bank" },
      "examplebank-robin": { name: "Example Bank" },
    },
    services: services ?? {
      fibbers_bridge: {
        bank_query: {},
      },
    },
    connection: { ...hass.connection, sendMessagePromise: send },
  };
}
