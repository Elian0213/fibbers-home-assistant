import { story } from "../src/story.js";

export default {
  title: "Cards/Status & Data/Sysmon",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Host telemetry tiles with an optional sparkline.",
      },
    },
  },
};

/** A server: four metric tiles + a CPU history sparkline. */
export const Server = story({
  type: "custom:fibbers-sysmon",
  title: "Server",
  metrics: [
    {
      label: "CPU",
      entity: "sensor.server_cpu",
      unit: "%",
      icon: "solar:cpu-bold-duotone",
    },
    {
      label: "Temp",
      entity: "sensor.server_temperature",
      unit: "°C",
      decimals: 1,
      icon: "solar:temperature-bold-duotone",
    },
    {
      label: "Disk",
      entity: "sensor.server_disk",
      unit: "%",
      icon: "solar:ssd-square-bold-duotone",
    },
    {
      label: "Memory",
      entity: "sensor.server_memory",
      unit: "%",
      icon: "solar:ssd-round-bold-duotone",
    },
  ],
  graph: "sensor.server_cpu",
});

/** Tiles only, no `graph:` — the sparkline area renders nothing. */
export const TilesOnly = story({
  type: "custom:fibbers-sysmon",
  title: "System",
  metrics: [
    {
      label: "CPU",
      entity: "sensor.server_cpu",
      unit: "%",
      icon: "solar:cpu-bold-duotone",
    },
    {
      label: "Memory",
      entity: "sensor.server_memory",
      unit: "%",
      icon: "solar:ssd-round-bold-duotone",
    },
  ],
});

/** No `title:` — the title is left out and the grid sits flush. */
export const Untitled = story({
  type: "custom:fibbers-sysmon",
  metrics: [
    {
      label: "Temp",
      entity: "sensor.server_temperature",
      unit: "°C",
      decimals: 1,
      icon: "solar:temperature-bold-duotone",
    },
    {
      label: "Disk",
      entity: "sensor.server_disk",
      unit: "%",
      icon: "solar:ssd-square-bold-duotone",
    },
  ],
});

/** Non-numeric states pass through untouched: a text uptime and a relative
 * timestamp render without a unit. */
export const TextStates = story({
  type: "custom:fibbers-sysmon",
  title: "Status",
  metrics: [
    {
      label: "Uptime",
      entity: "sensor.server_uptime",
      icon: "solar:clock-circle-bold-duotone",
    },
    {
      label: "Last boot",
      entity: "sensor.system_monitor_last_boot",
      icon: "solar:refresh-circle-bold-duotone",
    },
  ],
});

/** A missing or unavailable metric says so with its name, next to the healthy
 * tiles. */
export const Unavailable = story({
  type: "custom:fibbers-sysmon",
  title: "Server",
  metrics: [
    {
      label: "CPU",
      entity: "sensor.server_cpu",
      unit: "%",
      icon: "solar:cpu-bold-duotone",
    },
    {
      label: "Board",
      entity: "sensor.server_board",
      unit: "°C",
      icon: "solar:temperature-bold-duotone",
    },
  ],
});
