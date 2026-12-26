import { story } from "../src/story.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Master",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Full-width master switch. The subline lists the live blast radius; " +
          "`confirm: hold` guards the heavy instance and every press can be undone.",
      },
    },
  },
};

/** The everyday case — one tap, accent tone, the whole light group. */
export const AllLightsOff = story({
  type: "custom:fibbers-master",
  name: "All lights off",
  icon: "solar:lightbulb-bolt-bold-duotone",
  tone: "accent",
  confirm: "none",
  targets: {
    lights: ["light.all_lights"],
  },
});

/** The heavy case — red, hold-to-confirm, lamps + both TVs + the speaker. Lamps are
 *  counted (offline bulbs ignored), media named: "3 lights · Apple TV · …". */
export const Everything = story({
  type: "custom:fibbers-master",
  name: "Everything off",
  icon: "solar:power-bold-duotone",
  tone: "red",
  confirm: "hold",
  hold_ms: 700,
  undo: 12,
  targets: {
    lights: [
      "light.tv_strip",
      "light.floor_lamp",
      "light.desk",
      "light.kitchen",
      "light.bedroom",
    ],
    media_off: ["media_player.apple_tv", "media_player.television"],
    media_stop: ["media_player.living_room"],
  },
});

/** Nothing on → the subline says everything is off already, and the press is a no-op. */
export const AlreadyOff = story({
  type: "custom:fibbers-master",
  name: "Everything off",
  icon: "solar:power-bold-duotone",
  tone: "red",
  confirm: "hold",
  targets: {
    lights: ["light.hall", "light.desk"],
  },
});

/** A pinned `subtitle` replaces the auto inventory with a fixed line. */
export const FixedSubtitle = story({
  type: "custom:fibbers-master",
  name: "Everything off",
  subtitle: "Lights, TV and music",
  icon: "solar:power-bold-duotone",
  tone: "red",
  confirm: "hold",
  targets: {
    lights: ["light.all_lights"],
    media_stop: ["media_player.living_room"],
  },
});
