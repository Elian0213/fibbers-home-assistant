import { shows } from "../src/shows.js";
import { story } from "../src/story.js";
import { HASS, HASS_HOME } from "../src/hass.js";

export default {
  title: "Cards/Status & Data/Presence",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Who's home — person tiles with a summary.",
      },
    },
  },
};

/** No `people` given — auto-collects every `person.*`. Nobody home. */
export const NiemandThuis = story(
  { type: "custom:fibbers-presence" },
  { hass: HASS },
);

/** One of two home — Sam's icon is lit and the summary counts them. */
export const IemandThuis = story(
  {
    type: "custom:fibbers-presence",
    people: ["person.sam", "person.alex"],
  },
  { hass: HASS_HOME },
);

/** Explicit single-person list — one row, not home yet (away state). */
export const EnkelePersoon = story(
  {
    type: "custom:fibbers-presence",
    people: ["person.alex"],
  },
  { hass: HASS },
);

/** `title: false` drops the "Presence" header, leaving only the count and the rows. */
export const ZonderTitel = story(
  {
    type: "custom:fibbers-presence",
    title: false,
    people: ["person.sam", "person.alex"],
  },
  { hass: HASS_HOME },
);

/** Home Assistant doesn't know where someone is, e.g. without a phone. That isn't offline. */
export const Unknown = story(
  { type: "custom:fibbers-presence", people: ["person.sam"] },
  {
    hass: {
      ...HASS,
      states: {
        ...HASS.states,
        "person.sam": { ...HASS.states["person.sam"], state: "unknown" },
      },
    },
    play: shows("Unknown"),
  },
);
