/* The options of the remote, its form, and what is wrong with them. */
import type { ButtonConfig } from "@cards/home/buttons";
import type { ActionConfig } from "@shared/actions";
import type { LovelaceCardConfig } from "@/types/home-assistant";

import { COMMANDS, DPAD_MODES } from "./const";
import type { App } from "./device";
import type { TouchpadOptions } from "./touchpad-math";

/** A television or a box with its player. */
export interface RemoteDevice {
  entity?: string;
  media_player?: string;
  /** The player that makes the sound, when that's another one. */
  volume_entity?: string;
  name?: string;
  /** The kind of remote, when Home Assistant doesn't tell. */
  device?: string;
  /** Other commands than those of its kind. */
  commands?: Record<string, string>;
  dpad?: string;
  touchpad?: TouchpadOptions;
  sources?: "auto" | (string | App)[];
  favourites?: string[];
  /** A keyboard for an Apple TV. Home Assistant keeps every service call for a while, so also
   * what is typed; its recorder can leave `call_service` out. */
  typing?: boolean;
  /** What the power button does while it's off: an entity to turn on, or an action. */
  power_on?: string | ActionConfig;
  power_off?: string | ActionConfig;
}

export interface RemoteConfig extends LovelaceCardConfig, RemoteDevice {
  devices?: RemoteDevice[];
  shortcuts?: ButtonConfig[];
  remember?: boolean;
  auto_select?: string;
  keyboard?: boolean;
  haptics?: boolean;
  debug?: boolean;
}

export const EDITOR_SCHEMA = [
  { name: "entity", selector: { entity: { domain: "remote" } } },
  { name: "media_player", selector: { entity: { domain: "media_player" } } },
  { name: "volume_entity", selector: { entity: { domain: "media_player" } } },
  { name: "name", selector: { text: {} } },
  {
    name: "device",
    selector: { select: { options: Object.keys(COMMANDS) } },
  },
  { name: "dpad", selector: { select: { options: DPAD_MODES } } },
  {
    type: "expandable",
    name: "",
    title: "More devices, apps and shortcuts (YAML)",
    schema: [
      "devices",
      "shortcuts",
      "sources",
      "favourites",
      "commands",
      "touchpad",
      "power_on",
      "power_off",
    ].map((name) => ({ name, selector: { object: {} } })),
  },
  { name: "typing", selector: { boolean: {} } },
  { name: "remember", selector: { boolean: {} } },
  { name: "auto_select", selector: { select: { options: ["playing"] } } },
  { name: "keyboard", selector: { boolean: {} } },
  { name: "haptics", selector: { boolean: {} } },
];

const isMap = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const isSwitch = (value: unknown): boolean =>
  typeof value === "string"
    ? /^[a-z_]+\.\w+$/.test(value)
    : isMap(value) && typeof value.action === "string";

/** Why this device can't work, or nothing. */
function deviceProblem(d: RemoteDevice | undefined): string | undefined {
  if (!d?.entity?.startsWith?.("remote."))
    return "entity (a remote) is required; a speaker has fibbers-player";
  if (
    d.volume_entity != null &&
    !String(d.volume_entity).startsWith("media_player.")
  )
    return "volume_entity must be a media_player";
  if (d.device != null && !COMMANDS[d.device])
    return `device must be ${Object.keys(COMMANDS).join(", ")}`;
  if (d.device === "generic" && !d.commands)
    return "device: generic needs commands";
  if (d.dpad != null && !DPAD_MODES.includes(d.dpad))
    return `dpad must be ${DPAD_MODES.join(" or ")}`;
  if (d.touchpad != null && !isMap(d.touchpad)) return "touchpad must be a map";
  const pace = d.touchpad?.sensitivity as number | undefined;
  if (pace != null && !(pace >= 0.25 && pace <= 4))
    return "touchpad.sensitivity must be between 0.25 and 4";
  const wrong = (["power_on", "power_off"] as const).find(
    (key) => d[key] != null && !isSwitch(d[key]),
  );
  if (wrong) return `${wrong} must be an entity or an action`;
  if (d.sources != null && d.sources !== "auto" && !Array.isArray(d.sources))
    return "sources must be auto or a list";
  if ((d.sources || d.favourites) && !d.media_player)
    return "sources and favourites need media_player";
  return undefined;
}

/** Why the config can't work, or nothing. */
export function remoteProblem(config: RemoteConfig): string | undefined {
  const { devices, shortcuts } = config;
  if (shortcuts != null && !Array.isArray(shortcuts))
    return "shortcuts must be a list";
  if (!devices?.length) return deviceProblem(config);
  const problems = devices.map(deviceProblem);
  const first = problems.findIndex(Boolean);
  return first < 0 ? undefined : `devices[${first}]: ${problems[first]}`;
}

/** Where the chosen device is kept, for this list of devices. */
export const persistKey = (devices: RemoteDevice[]): string =>
  `fibbers:remote:${devices.map((d) => d.entity).join("|")}`;
