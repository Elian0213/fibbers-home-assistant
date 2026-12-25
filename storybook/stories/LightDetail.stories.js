import { expect, waitFor } from "storybook/test";

import { deepAll } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Light Detail",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Full light control — brightness in the lamp's colour, the colour wheel, favourites; for a room, the whole-room picker.",
      },
    },
  },
};

/** A single colour light: the header icon glows in the lamp's colour, the 44px
 * brightness bar is filled with it, the wheel (ring = colour, centre = warm↔cool
 * white) has a one-line legend, and the favourites are shared between lamps —
 * the current one is ringed, "+" saves the current colour, holding one removes it. */
export const Colour = story({
  type: "custom:fibbers-light-detail",
  entity: "light.tv_led_strip",
});

/** On the narrowest phone: every saved colour and white is a button of 44 by 44 px,
 * and they go to a next row instead of getting smaller. */
export const FavouritesNarrow = story(
  { type: "custom:fibbers-light-detail", entity: "light.tv_led_strip" },
  {
    width: 304,
    play: async ({ canvasElement }) => {
      const dots = () =>
        deepAll(canvasElement, ".flex-wrap > button").map((b) => {
          const { width, height } = b.getBoundingClientRect();
          return Math.min(width, height);
        });
      await waitFor(() => expect(dots().length).toBeGreaterThan(3));
      expect(Math.min(...dots())).toBeGreaterThanOrEqual(44);
    },
  },
);

/** Opened from a room/group: "Hele kamer" drives every lamp; the wheel carries a
 * named marker per lamp (linked lamps share one, "Bank + Gitaar"); the bar under it
 * drives the selected lamp and its linked ones; the list selects a lamp (and rings
 * its marker); "Alles deze kleur" copies the selected colour, "Bewaar als scène"
 * snapshots the room. Switch the toolbar's Frame to Desktop for the two-column
 * layout. */
export const Room = story({
  type: "custom:fibbers-light-detail",
  entity: "light.tv_led_strip",
  groupName: "Woonkamer",
  siblings: [
    "light.tv_led_strip",
    "light.kitchen_lsc_led_strip",
    "light.kitchen",
    "light.woonkamer_computer",
  ],
});

/** Room opened focused on a lamp that is off — the brightness slider keeps its knob
 * at 0% (dragging it turns the lamp on), instead of collapsing to an empty line. */
export const RoomOffLamp = story({
  type: "custom:fibbers-light-detail",
  entity: "light.woonkamer_computer",
  groupName: "Woonkamer",
  siblings: [
    "light.woonkamer_computer",
    "light.tv_led_strip",
    "light.kitchen_lsc_led_strip",
  ],
});

/** A colour-temperature-only light — brightness, a warmth slider and the white
 * favourites; no hue/saturation. */
export const TemperatureOnly = story({
  type: "custom:fibbers-light-detail",
  entity: "light.leeslamp",
});

/** A plain dimmable light — brightness only. */
export const Brightness = story({
  type: "custom:fibbers-light-detail",
  entity: "light.kitchen",
});

/** Unavailable — the controls collapse to the header, which says "Offline". */
export const Offline = story({
  type: "custom:fibbers-light-detail",
  entity: "light.hue_go_1",
});

/** Two lamps showing the same colour are linked: one marker, one tag ("Spot 1 +
 * Spot 2 + Spot 3"), and the selected-lamp bar drives all of them. */
export const RoomLinked = story({
  type: "custom:fibbers-light-detail",
  entity: "light.spot_1",
  groupName: "Keuken",
  siblings: [
    "light.spot_1",
    "light.spot_2",
    "light.spot_3",
    "light.kitchen_lsc_led_strip",
  ],
});

/** More than four lamps: the list scrolls and the two actions stay pinned under it. */
export const RoomManyLamps = story({
  type: "custom:fibbers-light-detail",
  entity: "light.tv_led_strip",
  groupName: "Woonkamer",
  siblings: [
    "light.tv_led_strip",
    "light.kitchen_lsc_led_strip",
    "light.kitchen",
    "light.woonkamer_computer",
    "light.leeslamp",
    "light.stekker_lamp",
  ],
});

/** The same room at desktop width — wheel (max 300px) left, controls right. */
export const RoomWide = story(
  {
    type: "custom:fibbers-light-detail",
    entity: "light.tv_led_strip",
    groupName: "Woonkamer",
    siblings: [
      "light.tv_led_strip",
      "light.kitchen_lsc_led_strip",
      "light.kitchen",
      "light.woonkamer_computer",
    ],
  },
  { parameters: { frameWidth: "900px" } },
);
