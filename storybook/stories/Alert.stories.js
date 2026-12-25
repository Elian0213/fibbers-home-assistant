import { expect, waitFor } from "storybook/test";

import { ALERT, alertHass } from "../src/home/alert.js";
import { fits } from "../src/shows.js";
import { inEnglish, story, renderCard } from "../src/story.js";
import { HASS, HASS_ALL_CLEAR, HASS_BATT_LOW } from "../src/hass.js";

export default {
  title: "Cards/Status & Data/Alert",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Attention card driven by real checks (offline lights, low batteries, updates).",
      },
    },
  },
};

const CHECKS = {
  type: "custom:fibbers-alert",
  checks: [
    { type: "unavailable_lights" },
    { type: "low_battery", below: 20 },
    { type: "updates" },
  ],
};

/** Checks firing — amber "Attention needed" tint, one row per finding that opens it. */
export const Findings = story(CHECKS, { hass: HASS });

/** Everything clear — neutral card with a green tick and "Alles in orde". */
export const AllesInOrde = story(CHECKS, { hass: HASS_ALL_CLEAR });

/** Only the offline-lights check — two unavailable Hue bulbs rolled into one line. */
export const OfflineLights = story(
  { type: "custom:fibbers-alert", checks: [{ type: "unavailable_lights" }] },
  { hass: HASS },
);

/** Low-battery check alone — the motion sensor at 8% trips the 20% threshold. */
export const LowBattery = story(
  {
    type: "custom:fibbers-alert",
    checks: [{ type: "low_battery", below: 20 }],
  },
  { hass: HASS_BATT_LOW },
);

/** Updates check alone — one pending Home Assistant Core update. */
export const Updates = story(
  { type: "custom:fibbers-alert", checks: [{ type: "updates" }] },
  { hass: HASS },
);

/** exclude_pattern silences the offline Hue bulbs, so the same hass reads all-clear. */
export const Excluded = story(
  {
    type: "custom:fibbers-alert",
    checks: [{ type: "unavailable_lights", exclude_pattern: "hue" }],
  },
  { hass: HASS },
);

const FINE = {
  "sensor.dimmer_switch_battery": { state: "64" },
  "light.bedroom": { state: "off" },
  "update.home_assistant_core": { state: "off" },
  "update.radio_one": { state: "off" },
  "update.hall_sensor": { state: "off" },
};

/** `variant: compact`: one line with how many things and what kind. It opens Needs you. */
export const Compact = story(ALERT, {
  hass: alertHass(),
  play: fits("3 things need you", "Battery, lamp, updates"),
});

/** One thing. */
export const CompactOne = story(ALERT, {
  hass: alertHass({ ...FINE, "light.bedroom": { state: "unavailable" } }),
  play: fits("1 thing needs you", "Lamp"),
});

/** On the narrowest phone the texts wrap inside the bar. */
export const CompactNarrow = story(ALERT, {
  hass: alertHass(),
  width: 320,
  play: fits("3 things need you", "Battery, lamp, updates"),
});

/** Nothing wrong: the compact card takes no room, and tells Home Assistant to take its cell away. */
export const CompactNothingWrong = {
  ...story(ALERT),
  render: () => {
    const column = document.createElement("div");
    column.addEventListener("card-visibility-changed", (e) => {
      column.dataset.visible = String(e.detail.value);
    });
    column.append(renderCard(ALERT, alertHass(FINE)));
    return column;
  },
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector("fibbers-alert");
    await waitFor(() => expect(card.hidden).toBe(true));
    await expect(card.getBoundingClientRect().height).toBe(0);
    await expect(card.parentElement.dataset.visible).toBe("false");
  },
};

/** In the editor of Home Assistant the compact card shows when nothing is wrong too. */
export const CompactInTheEditor = {
  ...story(ALERT),
  render: () => {
    const card = renderCard(ALERT, alertHass(FINE));
    card.preview = true;
    return card;
  },
  ...inEnglish(fits("All clear")),
};
