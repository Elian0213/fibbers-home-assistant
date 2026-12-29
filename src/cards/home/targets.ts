/* Turning a part of the house off in one go: what is on now, in words, and the way back. */
import { t } from "@shared/i18n";
import { friendlyName, isUnavail } from "@shared/util";
import type { HomeAssistant } from "@/types/home-assistant";

/** What a button turns off. */
export interface Targets {
  lights?: string[];
  /** Players that can be turned off. */
  media_off?: string[];
  /** Players that can only be stopped, as a Sonos. */
  media_stop?: string[];
  switches?: string[];
}

const KEYS = ["lights", "media_off", "media_stop", "switches"] as const;

type Active = Record<keyof Targets, string[]>;

// A television on standby is off, and so is a Sonos that waits.
const MEDIA_OFF = ["off", "standby", "idle"];
const PLAYING = ["playing", "buffering"];

/** Those that are on: only they change, and only they have to come back. */
export function activeOf(
  hass: HomeAssistant | undefined,
  targets: Targets,
): Active {
  const those = (
    ids: string[] | undefined,
    active: (state: string) => boolean,
  ): string[] =>
    (ids ?? []).filter((id) => {
      const st = hass?.states[id];
      return !!st && !isUnavail(st) && active(st.state);
    });
  const on = (state: string): boolean => state === "on";
  return {
    lights: those(targets.lights, on),
    media_off: those(targets.media_off, (s) => !MEDIA_OFF.includes(s)),
    media_stop: those(targets.media_stop, (s) => PLAYING.includes(s)),
    switches: those(targets.switches, on),
  };
}

export const idsOf = (targets: Targets): string[] =>
  KEYS.flatMap((key) => targets[key] ?? []);

/** "3 lamps, Apple TV, radio": the lamps counted, the rest by name. */
export function activeWords(
  hass: HomeAssistant | undefined,
  active: Active,
): string {
  const { lights, ...rest } = active;
  const parts = idsOf(rest).map((id) => friendlyName(hass?.states[id], id));
  if (lights.length)
    parts.unshift(t(hass, "buttons.lamps", { count: lights.length }));
  return parts.join(", ") || t(hass, "buttons.all_off");
}

/** Why these targets can't work, or nothing. */
export const targetsProblem = (targets: Targets): string | undefined => {
  const wrong = KEYS.find(
    (key) => targets[key] != null && !Array.isArray(targets[key]),
  );
  return wrong && `targets.${wrong} must be a list`;
};

/** The id of the scene with the states of before. Home Assistant refuses any other character. */
export const undoId = (name: string, index: number): string =>
  [
    "fibbers_undo",
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, ""),
    index,
  ]
    .filter((part) => part !== "")
    .join("_");

/** Turn them off. The states of before are in the scene `undo` then; false when that failed. */
export async function turnOff(
  hass: HomeAssistant,
  active: Active,
  undo: string,
): Promise<boolean> {
  const call = (
    domain: string,
    service: string,
    ids: string[],
    data: Record<string, unknown> = {},
  ): void => {
    if (ids.length)
      hass.callService(domain, service, { entity_id: ids, ...data });
  };
  // It has to be there before anything changes, or it restores nothing.
  let kept = true;
  try {
    await hass.callService("scene", "create", {
      scene_id: undo,
      snapshot_entities: idsOf(active),
    });
  } catch {
    kept = false;
  }
  call("light", "turn_off", active.lights, { transition: 2 });
  call("media_player", "turn_off", active.media_off);
  call("media_player", "media_stop", active.media_stop);
  call("switch", "turn_off", active.switches);
  return kept;
}
