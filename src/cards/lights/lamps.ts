/* Pure lamp accessors over `(hass, id)`. No config, no state: read one lamp's
 * state/attributes/derived colour. The element's active-lamp shorthands are thin
 * wrappers that pass `config.entity`. */
import { t } from "@shared/i18n";
import { clamp, isUnavail, isLight, brightnessPct } from "@shared/util";
import type { HomeAssistant, HassEntity } from "@/types/home-assistant";

import { STRIP_LO, STRIP_HI } from "./wheel-math";
import type { Favourite } from "./light-favourites";

const COLOR_MODES = ["hs", "rgb", "rgbw", "rgbww", "xy"];

export function lampState(
  hass: HomeAssistant | undefined,
  id: string,
): HassEntity | undefined {
  return hass && hass.states[id];
}

export function lampOn(hass: HomeAssistant | undefined, id: string): boolean {
  const st = lampState(hass, id);
  return !!st && st.state === "on";
}

/** True when the lamp is missing or reads unavailable/unknown. */
export function lampUnavail(
  hass: HomeAssistant | undefined,
  id: string,
): boolean {
  return isUnavail(lampState(hass, id));
}

/** One attribute off the lamp's state (undefined when absent). */
export function lampAttr(
  hass: HomeAssistant | undefined,
  id: string,
  k: string,
): unknown {
  const st = lampState(hass, id);
  return st && st.attributes ? st.attributes[k] : undefined;
}

/** The lamp's supported_color_modes, or [] when none are reported. */
export function lampModes(
  hass: HomeAssistant | undefined,
  id: string,
): string[] {
  return (lampAttr(hass, id, "supported_color_modes") as string[]) || [];
}

/** True when the lamp supports a colour mode (hs/rgb/xy…). */
export function lampHasColor(
  hass: HomeAssistant | undefined,
  id: string,
): boolean {
  return lampModes(hass, id).some((m) => COLOR_MODES.includes(m));
}

/** True when the lamp supports colour-temperature (the warm→cool white range). */
export function lampHasTemp(
  hass: HomeAssistant | undefined,
  id: string,
): boolean {
  return lampModes(hass, id).includes("color_temp");
}

/** The lamp's hs_color, or [0,0] when it reports none. */
export function lampHs(
  hass: HomeAssistant | undefined,
  id: string,
): [number, number] {
  const hs = lampAttr(hass, id, "hs_color");
  return Array.isArray(hs) ? (hs as [number, number]) : [0, 0];
}

/** The lamp's [min,max] kelvin, defaulting to the strip and guarding hi>lo. */
export function lampKRange(
  hass: HomeAssistant | undefined,
  id: string,
): [number, number] {
  const lo = Number(lampAttr(hass, id, "min_color_temp_kelvin")) || STRIP_LO;
  const hi = Number(lampAttr(hass, id, "max_color_temp_kelvin")) || STRIP_HI;
  return [lo, hi > lo ? hi : lo + 1];
}

/** The lamp's current colour temperature in kelvin, or null when absent. */
export function lampKelvin(
  hass: HomeAssistant | undefined,
  id: string,
): number | null {
  // Null for a lamp that is off, and Number(null) is 0.
  const k = Number(lampAttr(hass, id, "color_temp_kelvin") ?? NaN);
  return Number.isFinite(k) ? k : null;
}

/**
 * The lamp's real rendered colour for a swatch/dot: HA's rgb_color when present
 * (faithful for colour AND warm lamps), else a warm-white for an on lamp with no
 * colour data (e.g. an hs-mode light reporting color_mode "onoff"), else neutral.
 */
export function swatchColor(
  hass: HomeAssistant | undefined,
  id: string,
): string {
  if (!lampOn(hass, id)) return "#3a4446";
  const rgb = lampAttr(hass, id, "rgb_color");
  if (Array.isArray(rgb)) return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  const hs = lampAttr(hass, id, "hs_color");
  if (Array.isArray(hs))
    return `hsl(${Math.round(hs[0])} ${Math.round(clamp(hs[1], 20, 90))}% 55%)`;
  return "#ffe6c2";
}

/**
 * What the lamp is showing as a favourite-shaped value: a white ({ k }) when it
 * runs in colour-temperature mode (or can't do colour), else its hue/sat.
 */
export function lampColour(
  hass: HomeAssistant | undefined,
  id: string,
): Favourite | null {
  const k = lampKelvin(hass, id);
  const mode = lampAttr(hass, id, "color_mode");
  if (k != null && (mode === "color_temp" || !lampHasColor(hass, id)))
    return { k };
  const hs = lampAttr(hass, id, "hs_color");
  if (Array.isArray(hs)) return { h: Math.round(hs[0]), s: Math.round(hs[1]) };
  return k != null ? { k } : null;
}

type Hass = HomeAssistant | undefined;

/** The lamps behind these ids: those of a group, also of a group in a group, else the light. */
export function lampsOf(hass: Hass, ids: (string | undefined)[]): string[] {
  const lamps = new Set<string>();
  const seen = new Set<string>();
  const add = (id: string): void => {
    if (seen.has(id)) return;
    seen.add(id);
    const members: unknown = hass?.states[id]?.attributes.entity_id;
    if (!Array.isArray(members)) lamps.add(id);
    else members.filter((m) => isLight(m) && hass?.states[m]).forEach(add);
  };
  ids.filter(isLight).forEach(add);
  return [...lamps];
}

/** Whether there is anything to dim. A lamp that doesn't say may be. */
export const dims = (hass: Hass, lamps: string[]): boolean =>
  lamps.some((id) => {
    const modes = lampModes(hass, id);
    return !modes.length || modes.some((mode) => mode !== "onoff");
  });

/** How many of these lamps are on, and how bright those are; null when none of them says. */
export function lampsNow(
  hass: Hass,
  lamps: string[],
): { on: number; offline: boolean; pct: number | null } {
  let on = 0;
  let reached = 0;
  const levels: number[] = [];
  lamps.forEach((id) => {
    const st = hass?.states[id];
    if (!st || isUnavail(st)) return;
    reached += 1;
    if (st.state !== "on") return;
    on += 1;
    if (st.attributes.brightness != null) levels.push(brightnessPct(st));
  });
  return {
    on,
    offline: reached === 0,
    pct: levels.length
      ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length)
      : null,
  };
}

/** When a scene was last turned on, 0 for never. */
export const activatedAt = (st: HassEntity | null | undefined): number => {
  const at = Date.parse(st?.attributes.last_activated || st?.state || "");
  return Number.isNaN(at) ? 0 : at;
};

/** "2 of 3 on, 80%", "Off" or "Offline". */
export function lampsText(hass: Hass, lamps: string[]): string {
  const { on, pct, offline } = lampsNow(hass, lamps);
  if (offline) return t(hass, "common.offline");
  if (!on) return t(hass, "light_row.off");
  let words = "";
  if (lamps.length > 1)
    words = t(hass, "room.state_count", { on, total: lamps.length });
  else if (pct == null) words = t(hass, "light_row.on");
  return [words, pct == null ? "" : `${pct}%`].filter(Boolean).join(", ");
}
