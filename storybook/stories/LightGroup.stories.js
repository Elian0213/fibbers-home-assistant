import { a11yTodo, story } from "../src/story.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Light Group",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Master light control — power toggle and one 44px brightness bar for the whole group.",
      },
    },
  },
};

/** A room master: 2 of 4 on at mixed brightness (a tick per lamp, the spread on
 * the right), one bulb offline, and a stale ghost id skipped from the count. The
 * toggle switches every member; dragging the bar sets them all to one level;
 * tapping the tile or holding the bar opens the multi-lamp light-detail sheet. */
export const Mixed = story({
  type: "custom:fibbers-light-group",
  entity: "light.woonkamer_lampen",
  name: "Woonkamer",
  icon: "solar:sofa-2-bold-duotone",
});

/** All members on at the same brightness — no ticks, no spread. */
export const AllOn = story({
  type: "custom:fibbers-light-group",
  entity: "light.keuken_spots",
  name: "Keuken",
  icon: "solar:chef-hat-minimalistic-bold-duotone",
});

/** All members off — neutral surface, reads "Off". */
export const AllOff = story({
  type: "custom:fibbers-light-group",
  entity: "light.hal_lampen",
  name: "Hal",
});

/** All members unavailable — red secondary, bar disabled. */
export const AllOffline = story({
  type: "custom:fibbers-light-group",
  entity: "light.schuur_lampen",
  name: "Schuur",
});

/** No group entity — the `entities:` form synthesises the master. */
export const NoGroupEntity = story({
  type: "custom:fibbers-light-group",
  name: "Woonkamer",
  icon: "solar:sofa-2-bold-duotone",
  entities: ["light.tv_led_strip", "light.kitchen", "light.woonkamer_computer"],
});

a11yTodo(Mixed, AllOn, AllOff, AllOffline, NoGroupEntity);
