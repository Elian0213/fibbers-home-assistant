import { renderCard } from "../../src/story.js";
import { HASS } from "../../src/hass.js";

export default {
  title: "Pages/Gallery",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
};

const CARDS = [
  {
    type: "custom:fibbers-light",
    size: "small",
    name: "Living room",
    icon: "solar:sofa-2-bold-duotone",
    entities: ["light.tv_strip", "light.floor_lamp", "light.desk"],
  },
  {
    type: "custom:fibbers-media",
    entity: "media_player.living_room",
    name: "Living room",
    sources: [
      { name: "Radio One", source: "Radio One" },
      { name: "Jazz Corner", source: "Jazz Corner" },
      { name: "Harbor FM", source: "Harbor FM" },
    ],
  },
  {
    type: "custom:fibbers-graph",
    entity: "sensor.living_room_temperature",
    name: "Climate · living room",
    color: "amber",
    decimals: 1,
    show_stats: true,
  },
  { type: "custom:fibbers-value", entity: "climate.living_room" },
  {
    type: "custom:fibbers-weather",
    entity: "weather.home",
    name: "Home",
  },
  {
    type: "custom:fibbers-list",
    rows: [
      {
        kind: "needs_you",
        checks: [
          { type: "unavailable_lights" },
          { type: "low_battery", below: 20 },
          { type: "updates" },
        ],
      },
    ],
  },
  {
    type: "custom:fibbers-buttons",
    buttons: [
      { name: "Relax", icon: "solar:moon-bold-duotone", entity: "scene.relax" },
      {
        name: "Bright",
        icon: "solar:sun-bold-duotone",
        entity: "scene.bright",
      },
      {
        name: "Films",
        icon: "solar:clapperboard-play-bold-duotone",
        entity: "scene.films",
      },
      {
        name: "Romantic",
        icon: "solar:tea-cup-bold-duotone",
        entity: "scene.romantic",
      },
      {
        name: "Read",
        icon: "solar:book-2-bold-duotone",
        entity: "scene.read",
      },
      {
        name: "Night light",
        icon: "solar:moon-stars-bold-duotone",
        entity: "scene.night_light",
      },
    ],
  },
  {
    type: "custom:fibbers-list",
    rows: [
      {
        kind: "alarm",
        time: "input_datetime.alarm_time",
        enable: "input_boolean.alarm",
      },
    ],
  },
];

/** A gallery of the cards — the hero shot for the README. */
export const Gallery = {
  render: () => {
    const wrap = document.createElement("div");
    wrap.style.cssText =
      "display:grid;grid-template-columns:repeat(2,minmax(320px,1fr));align-items:start;" +
      `gap:14px;padding:20px;` +
      "font-family:Geist,system-ui,sans-serif;";
    CARDS.forEach((c) => {
      const el = renderCard(c, HASS);
      el.style.display = "block";
      wrap.appendChild(el);
    });
    return wrap;
  },
};
