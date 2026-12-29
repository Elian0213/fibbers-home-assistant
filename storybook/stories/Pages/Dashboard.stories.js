import { renderCard } from "../../src/story.js";
import { HASS } from "../../src/hass.js";

export default {
  title: "Pages/Dashboard",
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
};

// A phone-width "Home" view: a scrollable column of cards under the pinned nav bar.
const TITLE = {
  type: "custom:fibbers-title",
  variant: "home",
  name_from: "person.sam",
};

const ROOMS = [
  {
    type: "custom:fibbers-light",
    size: "small",
    name: "Living room",
    icon: "solar:sofa-2-bold-duotone",
    entities: ["light.tv_strip", "light.floor_lamp", "light.desk"],
  },
  {
    type: "custom:fibbers-light",
    size: "small",
    name: "Kitchen",
    icon: "solar:chef-hat-minimalistic-bold-duotone",
    entities: ["light.kitchen"],
  },
];

const LIGHT = {
  type: "custom:fibbers-light",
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

const NEEDS_YOU = {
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
};

const MOODS = {
  type: "custom:fibbers-buttons",
  buttons: [
    { name: "Relax", icon: "solar:moon-bold-duotone", entity: "scene.relax" },
    { name: "Bright", icon: "solar:sun-bold-duotone", entity: "scene.bright" },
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
  render: () => {
    const wrap = document.createElement("div");
    wrap.style.cssText =
      "max-width:390px;margin:0 auto;padding:16px 14px 96px;display:flex;flex-direction:column;" +
      `gap:12px;min-height:100dvh;` +
      "font-family:Geist,system-ui,sans-serif;";

    wrap.appendChild(renderCard(TITLE, HASS));

    const roomRow = document.createElement("div");
    roomRow.style.cssText =
      "display:grid;grid-template-columns:1fr 1fr;gap:12px;";
    ROOMS.forEach((r) => roomRow.appendChild(renderCard(r, HASS)));
    wrap.appendChild(roomRow);

    [LIGHT, GRAPH, NEEDS_YOU, MOODS].forEach((c) =>
      wrap.appendChild(renderCard(c, HASS)),
    );

    // connect the (invisible) nav controller so it attaches the bottom bar to body
    document.body.appendChild(renderCard(NAV, HASS));
    return wrap;
  },
};
