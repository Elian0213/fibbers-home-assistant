import { story } from "../src/story.js";
import { HASS } from "../src/hass.js";

export default {
  title: "Cards/Status & Data/Stat",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Single value tile — icon, label, value and unit.",
      },
    },
  },
};

/** Reads an entity — state, unit and name come from Home Assistant. */
export const Temperature = story({
  type: "custom:fibbers-stat",
  entity: "sensor.living_room_temperature",
  icon: "solar:temperature-bold-duotone",
  name: "Living room",
  decimals: 1,
});

/** A literal `value` with a secondary line and an up trend arrow — the server. */
export const Cpu = story({
  type: "custom:fibbers-stat",
  name: "Server",
  icon: "solar:cpu-bold-duotone",
  value: 51.1,
  unit: "°C",
  sub: "Disk 20.9% · memory 1.6 GB · up 2 days",
  trend: "up",
  color: "blue",
});

/** A battery entity in green with a down trend — draining, but fine. */
export const Battery = story({
  type: "custom:fibbers-stat",
  entity: "sensor.kitchen_battery",
  name: "Kitchen sensor",
  icon: "solar:battery-full-bold-duotone",
  color: "green",
  trend: "down",
});

/** Non-numeric values pass through untouched — a backup time. */
export const Backup = story({
  type: "custom:fibbers-stat",
  name: "Backup",
  icon: "solar:diskette-bold-duotone",
  value: "02:55",
  sub: "Done · next at 03:12",
});

/** A timestamp entity renders live relative time ("… ago") so a date can't overflow. */
export const Relative = story({
  type: "custom:fibbers-stat",
  entity: "sensor.system_monitor_last_boot",
  name: "Last boot",
  icon: "solar:restart-bold-duotone",
  color: "amber",
});

/** `absolute_time` opts a timestamp entity back into its full localised value. */
export const AbsoluteTime = story({
  type: "custom:fibbers-stat",
  entity: "sensor.backup_last",
  name: "Last backup",
  icon: "solar:diskette-bold-duotone",
  absolute_time: true,
});

/** An unavailable entity: its name with "Offline". */
export const Offline = story(
  {
    type: "custom:fibbers-stat",
    entity: "light.bedroom",
    name: "Bedroom",
    icon: "solar:temperature-bold-duotone",
    unit: "°C",
  },
  { hass: HASS },
);
