/**
 * Local barrel for the Home Assistant types the cards use. Re-exported from
 * `custom-card-helpers` (a dev-only, type-only dependency — nothing is bundled).
 * Import from here (`@/types/home-assistant`) so the underlying source can be
 * swapped in one place without touching every card.
 */
import type { HomeAssistant as PublishedHomeAssistant } from "custom-card-helpers";

export type {
  LovelaceCard,
  LovelaceCardEditor,
  LovelaceCardConfig,
} from "custom-card-helpers";

/** A single entity's state object, as found on `hass.states[entity_id]`. */
export type HassEntity = import("home-assistant-js-websocket").HassEntity;

/** An entity in `hass.entities`: what the registry tells the frontend. */
interface EntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  area_id?: string | null;
  labels?: string[];
  platform?: string;
  name?: string | null;
  hidden?: boolean;
  entity_category?: string | null;
  translation_key?: string | null;
  display_precision?: number | null;
}

interface DeviceRegistryEntry {
  area_id?: string | null;
  name?: string | null;
  name_by_user?: string | null;
}

interface AreaRegistryEntry {
  name: string;
}

/** The registries are on the object a card gets, but not on the published type. */
export interface HomeAssistant extends PublishedHomeAssistant {
  entities?: Record<string, EntityRegistryEntry>;
  devices?: Record<string, DeviceRegistryEntry>;
  areas?: Record<string, AreaRegistryEntry>;
}
