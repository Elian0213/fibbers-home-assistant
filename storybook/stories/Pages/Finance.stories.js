import { renderCard, pageColors } from "../../src/story.js";
import { HASS_FINANCE_BRIDGE } from "../../src/hass.js";

export default {
  title: "Pages/Finance",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
};

const CONFIG = {
  type: "custom:fibbers-finance",
  goal_name: "Raket naar de maan",
  goal_1_name: "Lancering",
  goal_2_name: "Baan om de aarde",
  goal_3_name: "Maanlanding",
  icon: "solar:rocket-bold-duotone",
  streak_entity: "sensor.boodschappen_reeks",
  agreements: { uitjes: "Hooguit één pretpark per kwartaal." },
  rows: [
    { type: "cap", name: "Uitjes", category: "uitjes" },
    {
      type: "counter",
      name: "Karaoke-avond, 1× per maand",
      entity: "counter.karaoke_avonden",
      max: 1,
    },
    {
      type: "waitlist",
      name: "Online aankopen wachten 48 uur",
      entity: "input_text.wachtlijst",
    },
    {
      type: "task",
      name: "Oude racefiets verkopen",
      entity: "input_boolean.racefiets_verkocht",
    },
  ],
};

/** The whole finance page as one card — one column on a phone, two from 700px. */
export const Finance = {
  render: (_args, ctx) => {
    const { bg } = pageColors(ctx);
    const wrap = document.createElement("div");
    wrap.style.cssText = `max-width:1100px;margin:0 auto;padding:16px;background:${bg};min-height:100dvh;box-sizing:border-box`;
    wrap.appendChild(renderCard(CONFIG));
    return wrap;
  },
};

/** With fibbers-bridge's bank API: the summary on the left, the detail on the
 * right from 1000px, the period table across both; one column on a phone. */
export const FinanceWithBank = {
  render: (_args, ctx) => {
    const { bg } = pageColors(ctx);
    const wrap = document.createElement("div");
    wrap.style.cssText = `max-width:1240px;margin:0 auto;padding:16px;background:${bg};min-height:100dvh;box-sizing:border-box`;
    wrap.appendChild(
      renderCard({ type: "custom:fibbers-finance" }, HASS_FINANCE_BRIDGE),
    );
    return wrap;
  },
};

// The cards of examples/finance-view.yaml, in its phone order.
const collapse = (id, title, icon, extra) => ({
  type: "custom:fibbers-collapse",
  id: `story-view-${id}`,
  title,
  icon,
  ...extra,
});

const stat = (entity, icon) => ({ type: "custom:fibbers-stat", entity, icon });

const VIEW = [
  [{ type: "custom:fibbers-day-budget" }, "full"],
  [{ type: "custom:fibbers-money-health" }],
  [{ type: "custom:fibbers-savings-target", variant: "compact" }],
  [
    collapse("income", "Inkomen", "solar:wallet-money-bold-duotone", {
      summary_entity: "sensor.bank_next_payday",
      cards: [stat("sensor.bank_next_payday", "solar:calendar-bold-duotone")],
    }),
  ],
  [
    collapse("fixed", "Vaste lasten", "solar:document-text-bold-duotone", {
      cards: [
        {
          type: "custom:fibbers-entities",
          filters: [{ entity_id: "^sensor\\.example_fixed_" }],
        },
      ],
    }),
  ],
  [
    collapse("accounts", "Rekeningen", "solar:card-bold-duotone", {
      summary_entity: "sensor.example_joint_account",
      cards: [
        stat("sensor.example_joint_account", "solar:wallet-money-bold-duotone"),
        stat("sensor.example_person_a_account", "solar:user-bold-duotone"),
        stat("sensor.example_person_b_account", "solar:user-bold-duotone"),
      ],
    }),
  ],
];

/** examples/finance-view.yaml with made-up sensors: one column on a phone in
 * the order day budget, health, savings, then the three collapses; from 900px
 * two columns with the day budget across both. */
export const HouseholdView = {
  render: (_args, ctx) => {
    const { bg } = pageColors(ctx);
    const wrap = document.createElement("div");
    wrap.style.cssText = `max-width:1100px;margin:0 auto;padding:16px;background:${bg};min-height:100dvh;box-sizing:border-box`;
    const grid = document.createElement("div");
    grid.className = "household-view";
    const style = document.createElement("style");
    style.textContent = `.household-view{display:grid;gap:12px;align-items:start}
      @media (min-width:900px){.household-view{grid-template-columns:1fr 1fr}
      .household-view>.full{grid-column:1/-1}}`;
    VIEW.forEach(([config, span]) => {
      const el = renderCard(config, HASS_FINANCE_BRIDGE);
      if (span) el.classList.add(span);
      grid.appendChild(el);
    });
    wrap.append(style, grid);
    return wrap;
  },
};
