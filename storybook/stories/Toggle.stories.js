import { story } from "../src/story.js";

export default {
  title: "Cards/Inputs & Controls/Toggle",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Switch row for input_boolean, switch and automation.",
      },
    },
  },
};

/** On state: accent icon tile and the pill switched to the right, with a static subline. */
export const On = story({
  type: "custom:fibbers-toggle",
  entity: "input_boolean.alarm_radio",
  name: "Radio",
  icon: "solar:soundwave-bold-duotone",
  secondary: "Plays Radio Two",
});

/** Off state: muted icon tile, pill to the left. */
export const Off = story({
  type: "custom:fibbers-toggle",
  entity: "switch.tv_screen_off",
  name: "Screen off",
  icon: "solar:tv-bold-duotone",
});

/** Secondary subline pulled live from another entity's formatted state. */
export const SecondaryEntity = story({
  type: "custom:fibbers-toggle",
  entity: "input_boolean.alarm",
  name: "Alarm",
  icon: "solar:alarm-bold-duotone",
  secondary_entity: "input_datetime.alarm_time",
});

/** Confirm guard: toggling pops a window.confirm before calling the service. */
export const Confirm = story({
  type: "custom:fibbers-toggle",
  entity: "input_boolean.alarm",
  name: "Alarm off",
  icon: "solar:alarm-turn-off-bold-duotone",
  confirm: true,
});

/** Missing / unavailable entity falls back to the not-available placeholder. */
export const Unavailable = story({
  type: "custom:fibbers-toggle",
  entity: "input_boolean.does_not_exist",
  name: "Radio",
});

/** Automation domain: an enabled automation renders on the shared pill switched to the right. */
export const Automation = story({
  type: "custom:fibbers-toggle",
  entity: "automation.lights_on_at_sunset",
  name: "Lights at sunset",
  icon: "solar:lightbulb-bolt-bold-duotone",
});
