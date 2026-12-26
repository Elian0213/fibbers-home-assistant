import { renderCard, pageColors } from "../../src/story.js";
import { HASS } from "../../src/hass.js";

export default {
  title: "Pages/Dashboard",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
};

// A phone-width "Home" view: a scrollable column of cards under the pinned nav bar.
const GREETING = {
  type: "custom:fibbers-greeting",
  name_from: "person.sam",
  lights: "light.all_lights",
  sensors: ["sensor.living_room_temperature"],
};

const ROOMS = [
  {
    type: "custom:fibbers-room",
    name: "Living room",
    icon: "solar:sofa-2-bold-duotone",
    entities: ["light.tv_strip", "light.floor_lamp", "light.desk"],
    sheet: "living-room",
  },
  {
    type: "custom:fibbers-room",
    name: "Kitchen",
    icon: "solar:chef-hat-minimalistic-bold-duotone",
    entities: ["light.kitchen"],
    sheet: "kitchen",
  },
];

const LIGHT = {
  type: "custom:fibbers-light-row",
  entity: "light.tv_strip",
  name: "TV strip",
};

const GRAPH = {
  type: "custom:fibbers-graph",
  entity: "sensor.living_room_temperature",
  name: "Climate · living room",
  color: "amber",
  decimals: 1,
  show_stats: true,
};

const ALERT = {
  type: "custom:fibbers-alert",
  checks: [
    { type: "unavailable_lights" },
    { type: "low_battery", below: 20 },
    { type: "updates" },
  ],
};

const SCENE = {
  type: "custom:fibbers-scene",
  favourites: 4,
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
  ],
};

// The first tab's path matches the iframe so it renders as the active tab.
const NAV = {
  type: "custom:fibbers-nav",
  tabs: [
    {
      name: "Home",
      icon: "solar:home-2-bold-duotone",
      path: location.pathname,
    },
    {
      name: "Lights",
      icon: "solar:lightbulb-bolt-bold-duotone",
      path: "/lights",
    },
    { name: "Music", icon: "solar:music-note-bold-duotone", path: "/music" },
    { name: "TV", icon: "solar:tv-bold-duotone", path: "/tv" },
    {
      name: "More",
      icon: "solar:menu-dots-bold-duotone",
      path: "/more",
      badge: { entity: "update.home_assistant_core", when: "on" },
    },
  ],
};

/** A composed phone "Home" view — the hero shot for the README. */
export const Dashboard = {
  render: (_args, ctx) => {
    const { bg, ink } = pageColors(ctx);
    const wrap = document.createElement("div");
    wrap.style.cssText =
      "max-width:390px;margin:0 auto;padding:16px 14px 96px;display:flex;flex-direction:column;" +
      `gap:12px;min-height:100dvh;background:${bg};color:${ink};` +
      "font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;";

    wrap.appendChild(renderCard(GREETING, HASS));

    const roomRow = document.createElement("div");
    roomRow.style.cssText =
      "display:grid;grid-template-columns:1fr 1fr;gap:12px;";
    ROOMS.forEach((r) => roomRow.appendChild(renderCard(r, HASS)));
    wrap.appendChild(roomRow);

    [LIGHT, GRAPH, ALERT, SCENE].forEach((c) =>
      wrap.appendChild(renderCard(c, HASS)),
    );

    // connect the (invisible) nav controller so it attaches the bottom bar to body
    document.body.appendChild(renderCard(NAV, HASS));
    return wrap;
  },
};
