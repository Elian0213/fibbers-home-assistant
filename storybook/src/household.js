/* Demo household for the finance stories: fibbers-bridge's household
 * sensors with invented people (Sam and Robin), invented companies and
 * invented amounts, and its bank history (household-bank.js) over the
 * bridge's websocket. Today is Monday 3 March 2031 in every story. */

import { makeHass } from "./hass.js";
import householdBankWs, {
  accountPayments,
  savingsMonths,
} from "./household-bank.js";

export const TODAY = "2031-03-03";

const day = (date, budget, noteKey = "normal", noteParams = {}) => ({
  date,
  budget,
  note_key: noteKey,
  note_params: noteParams,
});

const income = (person, kind, name, next, amount, late = false) => ({
  person,
  kind,
  name,
  last_date: null,
  last_amount: amount,
  next_date: next,
  amount,
  late,
});

const BILLS = [
  ["Polder Water", "Sam", "2031-02-28", 31, "paid", "2031-02-28"],
  ["Blinkfone", "Robin", "2031-03-01", 24, "late", null, 2],
  ["Haven Insurance", "Joint", "2031-03-02", 118, "open"],
  ["Landlord Co", "Joint", "2031-03-07", 845, "open"],
  ["Gridline Energy", "Joint", "2031-03-12", 96, "open"],
  ["Streamly", "Sam", "2031-03-16", 9, "open"],
].map(([name, owner, due, amount, status, paidOn = null, late = 0]) => ({
  name,
  owner,
  due_date: due,
  amount,
  status,
  paid_on: paidOn,
  days_late: late,
  amount_changed: false,
  due_month: due.slice(0, 7),
  rent: name === "Landlord Co",
}));

const line = (key, section, done, expected = 0, rest = {}) => ({
  key,
  section,
  person: null,
  name: null,
  amount: done + expected,
  done,
  expected,
  done_on: done ? "2031-02-28" : null,
  expected_on: expected ? "2031-03-07" : null,
  late: false,
  ...rest,
});

/**
 * The day budget's `calculation`: €862 over the 18 days to Sam's salary, in
 * two parts as Robin's income of the 7th can't be spent before it is in.
 * `even`: €756, which is the same every day.
 */
export function calculationAttrs({ even = false } = {}) {
  const spent = even ? -1606 : -1500;
  return {
    since: "2031-02-21",
    until: "2031-03-20",
    days: 18,
    next_payday: { date: "2031-03-21", person: "Sam" },
    lines: [
      line("salary", "in", 0, 1960, { person: "Robin" }),
      line("salary", "in", 1710, 0, {
        person: "Sam",
        done_on: "2031-02-21",
      }),
      line("allowance", "in", 87, 87, {
        person: "Joint",
        name: "zorgtoeslag",
        expected_on: "2031-03-02",
        late: true,
      }),
      line("other_income", "in", 40, 0, { done_on: "2031-02-26" }),
      line("opening", "in", 288, 0, { done_on: "2031-02-21" }),
      line("rent", "out", 0, -845),
      line("fixed_costs", "out", -31, -247, {
        expected_on: "2031-03-01",
        late: true,
      }),
      line("savings", "out", -300, -380),
      line("spent", "out", spent),
      line("own_accounts", "out", -7),
    ],
    total_in: 4172,
    total_out: -1810 + spent,
    remaining: 2362 + spent,
    parts: even
      ? [
          {
            start: TODAY,
            end: "2031-03-20",
            days: 18,
            per_day: 42,
            income: null,
          },
        ]
      : [
          {
            start: TODAY,
            end: "2031-03-06",
            days: 4,
            per_day: 42,
            income: {
              date: "2031-03-07",
              kind: "salary",
              person: "Robin",
              name: null,
              amount: 1960,
            },
          },
          {
            start: "2031-03-07",
            end: "2031-03-20",
            days: 14,
            per_day: 49.57,
            income: null,
          },
        ],
  };
}

/** `sensor.household_day_budget`'s attributes. */
export function dayBudgetAttrs({
  over = false,
  flow = true,
  belowUsual = false,
} = {}) {
  const today = over
    ? { date: TODAY, budget: 42, spent: 57, left: -15 }
    : { date: TODAY, budget: 42, spent: 16, left: 26 };
  return {
    friendly_name: "Household Day budget",
    unit_of_measurement: "€",
    currency: "EUR",
    today,
    tomorrow: day("2031-03-04", 51),
    week_from_tomorrow: {
      start: "2031-03-04",
      end: "2031-03-10",
      total: 284,
      days: [
        day("2031-03-04", 51),
        day("2031-03-05", 51),
        day("2031-03-06", 51),
        day("2031-03-07", 29, "income_expected", { person: "Robin" }),
        day("2031-03-08", 29),
        day("2031-03-09", 29, "holiday", { name: "Harbour Day" }),
        day("2031-03-10", 44),
      ],
    },
    period: {
      start: "2031-02-21",
      end: "2031-03-20",
      day_index: 11,
      days_total: 28,
    },
    next_income: { date: "2031-03-07", person: "Robin", amount: 1960 },
    incomes: [
      income("Robin", "salary", null, "2031-03-07", 1960),
      income("Joint", "allowance", "zorgtoeslag", "2031-03-02", 87, true),
      income("Sam", "salary", null, "2031-03-14", 1710),
    ],
    explanation_key: over ? "over_budget" : "until_income",
    explanation_params: over
      ? { over: 15, per_day_from_tomorrow: 47, date: "2031-03-07", days: 4 }
      : { per_day: 51, days: 4, date: "2031-03-07", person: "Robin" },
    // From fibbers-bridge 0.11.0 and up; `flow: false` is 0.10.0 itself.
    period_flow: flow
      ? {
          until: "2031-03-20",
          days: 18,
          bills: 1092,
          to_savings: 380,
          free: 846,
        }
      : undefined,
    next_period: flow
      ? {
          start: "2031-03-21",
          end: "2031-04-20",
          days: 31,
          income: 3670,
          bills: 1650,
          to_savings: 760,
          free: 1260,
          per_day: 40.65,
        }
      : undefined,
    calculation: calculationAttrs(),
    usual_per_day: 90,
    lasts_until: "2031-03-12",
    below_usual: belowUsual,
    fixed_costs_due: BILLS,
    fixed_costs_summary: {
      paid: { count: 1, total: 31 },
      open: { count: 4, total: 1068 },
      late: { count: 1, total: 24 },
      to_keep: 1092,
    },
  };
}

/** `sensor.household_savings`'s attributes; `behind` falls short of the goal. */
export function savingsAttrs({ behind = true, goal = true } = {}) {
  return {
    friendly_name: "Household Savings",
    unit_of_measurement: "€",
    device_class: "monetary",
    goal: goal ? 12000 : null,
    goal_date: goal ? "2031-09-30" : null,
    progress_pct: 62,
    needed_this_period: 380,
    needed_per_payday: 760,
    paydays_left: 6,
    paydays_remaining: [
      { date: "2031-03-07", person: "Robin" },
      { date: "2031-04-04", person: "Robin" },
      { date: "2031-05-02", person: "Robin" },
      { date: "2031-06-06", person: "Robin" },
      { date: "2031-07-04", person: "Robin" },
      { date: "2031-08-01", person: "Robin" },
    ],
    projected_at_goal_date: behind ? 11580 : 12260,
    shortfall: behind ? 420 : 0,
    avg_per_payday: behind ? 690 : 800,
    months: savingsMonths(),
  };
}

/** `sensor.household_money_health`'s attributes. */
export function moneyHealthAttrs({ advice = true } = {}) {
  return {
    friendly_name: "Household Money health",
    device_class: "enum",
    options: ["good", "almost", "attention"],
    signals: [],
    advice: advice
      ? [
          {
            key: "save_on_payday",
            params: { amount: 760, date: "2031-03-07" },
          },
          { key: "cover_fixed_costs", params: { amount: 1092, to_keep: 1092 } },
          { key: "max_per_day", params: { amount: 29, date: "2031-03-20" } },
        ]
      : [],
  };
}

// Example Bank's sensors: a balance (with its newest 25 payments) and the
// reads today per account, and when the bank was last read.
const ACCOUNTS = [
  ["joint", "Joint", "412.80", "CACC"],
  ["sam", "Sam", "236.15", "CACC"],
  ["robin", "Robin", "1048.60", "CACC"],
];
const READS = { joint: "2", sam: "1", robin: "1" };

const BANK_SENSORS = Object.fromEntries([
  ...ACCOUNTS.map(([key, name, balance, type]) => [
    `sensor.examplebank_${key}_balance`,
    () => [
      balance,
      {
        friendly_name: `Example Bank ${name} balance`,
        unit_of_measurement: "EUR",
        account_type: type,
        recent_transactions: accountPayments(name).slice(0, 25),
      },
    ],
  ]),
  ...ACCOUNTS.map(([key, name]) => [
    `sensor.examplebank_${key}_reads_today`,
    () => [READS[key], { friendly_name: `Example Bank ${name} reads today` }],
  ]),
]);

// The registry entries the cards find the bank sensors by.
const registry = (id) => {
  let key = "last_sync";
  if (id.endsWith("_balance")) key = "balance";
  else if (id.endsWith("_reads_today")) key = "reads_today";
  return {
    entity_id: id,
    platform: "fibbers_bridge",
    translation_key: key,
    device_id: "examplebank",
  };
};

/** The bank read at another time: the store's cache starts over. */
export const READ_LATER = {
  "sensor.examplebank_last_sync": [
    "2031-03-03T09:15:00+00:00",
    { friendly_name: "Example Bank Last sync", device_class: "timestamp" },
  ],
};

const SENSORS = {
  ...BANK_SENSORS,
  "sensor.household_day_budget": () => ["26", dayBudgetAttrs()],
  "sensor.household_savings": () => ["7450", savingsAttrs()],
  "sensor.household_money_health": () => ["almost", moneyHealthAttrs()],
  "sensor.examplebank_last_sync": () => [
    "2031-03-03T07:40:00+00:00",
    { friendly_name: "Example Bank Last sync", device_class: "timestamp" },
  ],
};

/**
 * A hass with the household sensors. `patch` replaces sensors for one
 * story: `{ id: [state, attributes] }`, or `{ id: null }` to leave it out.
 */
export function householdHass(patch = {}) {
  const hass = makeHass({ financeBridge: true });
  const states = { ...hass.states };
  const all = {
    ...Object.fromEntries(Object.entries(SENSORS).map(([id, f]) => [id, f()])),
    ...patch,
  };
  Object.entries(all).forEach(([id, value]) => {
    if (!value) {
      delete states[id];
      return;
    }
    const [state, attributes] = value;
    states[id] = {
      entity_id: id,
      state,
      attributes,
      last_changed: "",
      last_updated: "",
    };
  });
  const send = hass.connection.sendMessagePromise;
  const bankIds = Object.keys(all).filter(
    (id) => id.startsWith("sensor.examplebank_") && all[id],
  );
  return {
    ...hass,
    language: "en",
    states,
    entities: {
      ...hass.entities,
      ...Object.fromEntries(bankIds.map((id) => [id, registry(id)])),
    },
    devices: { ...hass.devices, examplebank: { name: "Example Bank" } },
    connection: {
      ...hass.connection,
      sendMessagePromise: (msg) => householdBankWs(msg) ?? send(msg),
    },
  };
}

/**
 * A household whose bridge answers every websocket call with `send`.
 * `patch` as for householdHass.
 */
export function socketHass(send, patch = {}) {
  const hass = householdHass(patch);
  return {
    ...hass,
    connection: { ...hass.connection, sendMessagePromise: send },
  };
}

const EMPTY_LINE = {
  values: [],
  flags: [],
  total: 0,
  total_with_partial: 0,
  average: 0,
};

/** A spending table without a single month: a bank with no history yet. */
export const NO_SPENDING = {
  basis: "month",
  columns: [],
  rows: [],
  total: EMPTY_LINE,
  savings: { ...EMPTY_LINE, in: [], out: [] },
  threshold: { pct: 25, min: 10 },
};
