import { renderCard, pageColors } from "../../src/story.js";
import { HASS } from "../../src/hass.js";

export default {
  title: "Pages/Gallery",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
};

const CARDS = [
  {
    type: "custom:fibbers-room",
    name: "Living room",
    icon: "solar:sofa-2-bold-duotone",
    entities: ["light.tv_strip", "light.floor_lamp", "light.desk"],
    sheet: "living-room",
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
  { type: "custom:fibbers-climate", entity: "climate.living_room" },
  {
    type: "custom:fibbers-weather",
    entity: "weather.home",
    name: "Home",
  },
  {
    type: "custom:fibbers-alert",
    checks: [
      { type: "unavailable_lights" },
      { type: "low_battery", below: 20 },
      { type: "updates" },
    ],
  },
  {
    type: "custom:fibbers-scene",
    favourites: 6,
    scenes: [
      { name: "Relax", icon: "solar:moon-bold-duotone", scene: "scene.relax" },
      { name: "Bright", icon: "solar:sun-bold-duotone", scene: "scene.bright" },
      {
        name: "Films",
        icon: "solar:clapperboard-play-bold-duotone",
        scene: "scene.films",
      },
      {
        name: "Romantic",
        icon: "solar:tea-cup-bold-duotone",
        scene: "scene.romantic",
      },
      {
        name: "Read",
        icon: "solar:book-2-bold-duotone",
        scene: "scene.read",
      },
      {
        name: "Night light",
        icon: "solar:moon-stars-bold-duotone",
        scene: "scene.night_light",
      },
    ],
  },
  {
    type: "custom:fibbers-scheduler",
    name: "Alarm",
    time: "input_datetime.alarm_time",
    enable: "input_boolean.alarm",
    duration: "input_number.alarm_fade",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  },
];

/** A gallery of the cards on the dark theme — the hero shot for the README. */
export const Gallery = {
  render: (_args, ctx) => {
    const { bg, ink } = pageColors(ctx);
    const wrap = document.createElement("div");
    wrap.style.cssText =
      "display:grid;grid-template-columns:repeat(2,minmax(320px,1fr));align-items:start;" +
      `gap:14px;padding:20px;background:${bg};color:${ink};` +
      "font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;";
    CARDS.forEach((c) => {
      const el = renderCard(c, HASS);
      el.style.display = "block";
      wrap.appendChild(el);
    });
    return wrap;
  },
};
