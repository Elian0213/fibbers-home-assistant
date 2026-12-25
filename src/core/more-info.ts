/* Opens a Fibbers window instead of Home Assistant's more-info dialog for the entities it
 * has one for. A capture-phase `hass-more-info` listener on window is there before Home
 * Assistant's own. The nav turns it on with `more_info: true`, so it never runs on another
 * dashboard. What it doesn't know falls through to Home Assistant's own dialog. */
import { closeWindow, windowEntity } from "@/foundation/window";
import { openCards } from "@/foundation/window-cards";
import { openRoom } from "@cards/lights/room-window";
import { openMotion } from "@cards/sensors/motion-window";
import { openTemperature } from "@cards/sensors/temperature-window";
import { openWeather } from "@cards/sensors/weather-window";
import { nav } from "@core/nav-stack";
import type { HomeAssistant } from "@/types/home-assistant";

/** The `hass-more-info` event detail HA dispatches, plus what Fibbers cards add. */
interface MoreInfoDetail {
  entityId?: string;
  /** The lamps of a room, to switch between in the window of one of them. */
  siblings?: string[];
  groupName?: string;
  /** What belongs to a motion sensor, e.g. the light it turns on. */
  related?: string[];
  /** A name for the title, when the card has one. */
  name?: string;
}

/** <home-assistant> exposes the live hass object as an instance property. */
type HomeAssistantEl = Element & { hass?: HomeAssistant };

const currentHass = (): HomeAssistant | null => {
  if (nav.hassRef) return nav.hassRef;
  const el = document.querySelector<HomeAssistantEl>("home-assistant");
  return (el && el.hass) || null;
};

const MOTION = ["motion", "occupancy", "presence"];

const card = (type: string, entity: string, more = {}) => ({
  type: `custom:fibbers-${type}`,
  entity,
  ...more,
});

/** Opens the window of an entity; false when Home Assistant's own dialog has to. */
function open(
  hass: HomeAssistant,
  id: string,
  { siblings, groupName, related, name }: MoreInfoDetail,
): boolean {
  const st = hass.states[id];
  const [domain] = id.split(".");
  const heading = st.attributes.friendly_name || id;
  const cards = (list: unknown[], title = heading, wide = false): boolean => {
    openCards({ heading: title, cards: list, hass, entity: id, wide });
    return true;
  };
  switch (domain) {
    case "sensor":
      if (!Number.isFinite(Number(st.state))) return false;
      openTemperature(hass, id, name);
      return true;
    case "binary_sensor":
      if (!MOTION.includes(st.attributes.device_class ?? "")) return false;
      openMotion(hass, id, related);
      return true;
    case "weather":
      openWeather(hass, id);
      return true;
    case "media_player":
      return cards([card("media", id)]);
    case "climate":
      return cards([card("climate", id)]);
    case "light": {
      const lamps = (siblings ?? []).filter((s) => hass.states[s]);
      if (lamps.length > 1)
        return cards(
          [
            card("light-detail", id, {
              siblings: lamps,
              groupName,
              in_window: true,
            }),
          ],
          groupName || heading,
          true,
        );
      // A group of lamps is a room; one lamp has the color wheel.
      if (Array.isArray(st.attributes.entity_id)) {
        openRoom(hass, { name: heading, entity: id });
        return true;
      }
      return cards([card("light-detail", id)]);
    }
    default:
      return false;
  }
}

function handle(e: Event): void {
  const detail: MoreInfoDetail =
    (e as CustomEvent<MoreInfoDetail>).detail || {};
  const id = detail.entityId;
  const hass = currentHass();
  if (!id || !hass?.states[id]) return;
  // A card inside the window asks for the same entity again: it's open already.
  if (windowEntity() === id) {
    e.stopImmediatePropagation();
    return;
  }
  if (open(hass, id, detail)) e.stopImmediatePropagation();
}

let on = false;

/**
 * Start opening Fibbers windows for more-info. Called when the nav has `more_info: true`;
 * calling it again does nothing.
 */
export function enableMoreInfo(): void {
  if (on) return;
  on = true;
  window.addEventListener("hass-more-info", handle, true);
}

/** Stop, and close any open window. Called when the nav goes or `more_info` is off. */
export function disableMoreInfo(): void {
  if (!on) return;
  on = false;
  window.removeEventListener("hass-more-info", handle, true);
  closeWindow();
}
