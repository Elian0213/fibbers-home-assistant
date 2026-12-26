import { story } from "../src/story.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Chips",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "A row of action pills.",
      },
    },
  },
};

/** An action pill row mixing toggle, call-service and navigate chips; "Alarm"
 * is marked as on via `active_when`. */
export const Default = story({
  type: "custom:fibbers-chips",
  chips: [
    {
      name: "Alarm",
      icon: "solar:alarm-bold-duotone",
      action: { action: "toggle", entity: "input_boolean.alarm" },
      active_when: { entity: "input_boolean.alarm", state: "on" },
    },
    {
      name: "All off",
      icon: "solar:power-bold-duotone",
      action: {
        action: "call-service",
        service: "light.turn_off",
        target: { entity_id: "light.all_lights" },
      },
    },
    {
      name: "Music",
      icon: "solar:music-note-bold-duotone",
      action: {
        action: "navigate",
        navigation_path: "/home/music",
      },
    },
  ],
});

/** Two chips wired to the same boolean: one tints active (state "on"), the other
 * stays inactive — the side-by-side contrast of the `active_when` tint. */
export const ActiveVsInactive = story({
  type: "custom:fibbers-chips",
  chips: [
    {
      name: "Radio on",
      icon: "solar:radio-bold-duotone",
      action: { action: "toggle", entity: "input_boolean.alarm_radio" },
      active_when: { entity: "input_boolean.alarm_radio", state: "on" },
    },
    {
      name: "Radio off",
      icon: "solar:radio-bold-duotone",
      action: { action: "toggle", entity: "input_boolean.alarm_radio" },
      active_when: { entity: "input_boolean.alarm_radio", state: "off" },
    },
  ],
});

/** Icon-only chips (no `name`): the label span collapses so the pill hugs the glyph. */
export const IconOnly = story({
  type: "custom:fibbers-chips",
  chips: [
    {
      icon: "solar:home-bold-duotone",
      action: { action: "navigate", navigation_path: "/home" },
    },
    {
      icon: "solar:lightbulb-bolt-bold-duotone",
      action: { action: "toggle", entity: "light.all_lights" },
      active_when: { entity: "light.all_lights", state: "on" },
    },
    {
      icon: "solar:settings-bold-duotone",
      action: { action: "more-info", entity: "light.all_lights" },
    },
  ],
});

/** Text-only chips (no `icon`): plain rounded pills with just a label. */
export const TextOnly = story({
  type: "custom:fibbers-chips",
  chips: [
    { name: "Relax", action: { action: "toggle", entity: "scene.relax" } },
    { name: "Films", action: { action: "toggle", entity: "scene.films" } },
    {
      name: "Night light",
      action: { action: "toggle", entity: "scene.night_light" },
    },
  ],
});

/** A long chip list that wraps onto multiple rows to show the flex-wrap gap spacing. */
export const Wrapping = story({
  type: "custom:fibbers-chips",
  chips: [
    {
      name: "Relax",
      icon: "solar:moon-bold-duotone",
      action: { action: "toggle", entity: "scene.relax" },
    },
    {
      name: "Bright",
      icon: "solar:sun-bold-duotone",
      action: { action: "toggle", entity: "scene.bright" },
    },
    {
      name: "Films",
      icon: "solar:clapperboard-play-bold-duotone",
      action: { action: "toggle", entity: "scene.films" },
    },
    {
      name: "Romantic",
      icon: "solar:cup-hot-bold-duotone",
      action: { action: "toggle", entity: "scene.romantic" },
    },
    {
      name: "Sunset",
      icon: "solar:bath-bold-duotone",
      action: { action: "toggle", entity: "scene.sunset" },
    },
    {
      name: "Read",
      icon: "solar:book-bold-duotone",
      action: { action: "toggle", entity: "scene.read" },
    },
    {
      name: "Party",
      icon: "solar:star-fall-bold-duotone",
      action: { action: "toggle", entity: "scene.party" },
    },
    {
      name: "Night light",
      icon: "solar:moon-stars-bold-duotone",
      action: { action: "toggle", entity: "scene.night_light" },
    },
  ],
});
