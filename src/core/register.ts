import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

type Decorator = (cls: CustomElementConstructor) => void;
type Config = Record<string, unknown>;
interface Variant {
  label: string;
  config: Config;
}

/** What a card offers for an entity, without `type`: one config, variants with a label, or null. */
type Suggest = (
  hass: HomeAssistant,
  entityId: string,
) => Config | Variant[] | null;

interface CardOptions {
  /** The id of its page in the published Storybook, without `--docs`. */
  docs?: string;
  /** `false` when the stub config only renders in a home that has its entities. */
  preview?: boolean;
  suggest?: Suggest;
}

const SITE = "https://elian0213.github.io/fibbers-home-assistant/";

/** Defines the element of a window or a sheet. A second load of the bundle leaves it alone. */
export const registerElement =
  (tag: string): Decorator =>
  (cls) => {
    if (!customElements.get(tag)) customElements.define(tag, cls);
  };

/** Defines a card and adds it to Home Assistant's card picker, in the order index.ts loads them. */
export const registerCard =
  (
    tag: string,
    name: string,
    description: string,
    { docs, preview = true, suggest }: CardOptions = {},
  ): Decorator =>
  (cls) => {
    registerElement(tag)(cls);
    window.customCards ??= [];
    if (window.customCards.some((one) => one.type === tag)) return;
    const type = `custom:${tag}`;
    window.customCards.push({
      type: tag,
      name,
      description,
      preview, // live thumbnail in the card picker (getStubConfig)
      documentationURL: docs ? `${SITE}?path=/docs/${docs}--docs` : SITE,
      ...(suggest && {
        getEntitySuggestion: (hass, entityId) => {
          const offer = suggest(hass, entityId);
          if (!offer) return null;
          return Array.isArray(offer)
            ? offer.map(({ label, config }) => ({
                label,
                config: { type, ...config },
              }))
            : { config: { type, ...offer } };
        },
      }),
    });
  };

const domain = (id: string): string => id.split(".")[0];

/** Offers a card for an entity of these domains, as its `entity`. */
export const forDomains =
  (...domains: string[]): Suggest =>
  (_hass, id) =>
    domains.includes(domain(id)) ? { entity: id } : null;

/** A config as the card and as its tile. */
export const withTile = (config: Config): Variant[] => [
  { label: "Card", config },
  { label: "Tile", config: { ...config, variant: "tile" } },
];

/** A sensor that reads a number, of one of these device classes when any are given. */
export const isNumericSensor = (
  st: HassEntity | undefined,
  ...classes: string[]
): st is HassEntity =>
  !!st &&
  domain(st.entity_id) === "sensor" &&
  st.state.trim() !== "" &&
  Number.isFinite(Number(st.state)) &&
  (!classes.length || classes.includes(String(st.attributes.device_class)));

/** For a stub config: the first entity that fits, of those not on a dashboard yet, then of the others. */
export const pickWhere = (
  hass: HomeAssistant,
  entities: string[],
  entitiesFallback: string[],
  fits: (st: HassEntity) => boolean,
): string | undefined =>
  [...entities, ...entitiesFallback].find((id) => {
    const st = hass.states[id];
    return !!st && fits(st);
  });
