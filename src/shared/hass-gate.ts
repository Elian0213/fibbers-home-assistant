/* ================================================================== *
 * hass-gate — the shouldUpdate filter of the cards that read one or two
 * entities. Home Assistant hands a custom card a new hass on every state
 * change in the house, and replaces an entity's state object whenever that
 * entity changes, so comparing the watched state objects by identity (plus
 * the language and theme the card renders with) skips every other push.
 * ================================================================== */
import type { PropertyValues } from "lit";

import type { HomeAssistant } from "@/types/home-assistant";

type HassLike = Pick<HomeAssistant, "states" | "locale" | "language"> & {
  themes?: unknown;
};

/**
 * True when a card must re-render: anything besides hass changed, there was no
 * hass before, or a watched entity, the locale or the theme differs.
 * @param changed — the `changedProperties` of shouldUpdate
 * @param hass — the card's current hass
 * @param ids — the entities the card renders (unset ones are skipped)
 */
export function hassChanged(
  changed: PropertyValues,
  hass: HassLike | undefined,
  ids: (string | undefined)[],
): boolean {
  if (changed.size > 1 || !changed.has("hass")) return true;
  const old = changed.get("hass") as HassLike | undefined;
  if (!old || !hass) return true;
  return (
    ids.some((id) => !!id && old.states[id] !== hass.states[id]) ||
    old.locale !== hass.locale ||
    old.language !== hass.language ||
    old.themes !== hass.themes
  );
}
