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
