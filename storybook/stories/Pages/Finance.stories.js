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
      renderCard(
        { type: "custom:fibbers-finance", accounts_path: "#rekeningen" },
        HASS_FINANCE_BRIDGE,
      ),
    );
    return wrap;
  },
};
