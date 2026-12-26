import { expect } from "storybook/test";

import { homeHass } from "../src/home-pages.js";
import { deepAll, fits } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Devices & Media/Media",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Media player — now-playing, transport, volume, sources.",
      },
    },
  },
};

/** Full player: title/artist, transport, volume slider and auto source chips. */
export const Playing = story({
  type: "custom:fibbers-media",
  entity: "media_player.kitchen",
  name: "Kitchen",
  sources: "auto",
});

/** Paused player with a custom-labelled source list. */
export const Paused = story({
  type: "custom:fibbers-media",
  entity: "media_player.bedroom",
  name: "Bedroom",
  sources: [
    { name: "One", source: "Radio One" },
    { name: "Jazz", source: "Jazz Corner" },
    { name: "Harbor", source: "Harbor FM" },
  ],
});

/** A film on the Apple TV: video tile icon, transport + sources but no volume
 * slider (advertises VOLUME_SET yet reports no level, so it stays hidden). */
export const Video = story({
  type: "custom:fibbers-media",
  entity: "media_player.apple_tv",
  name: "Apple TV",
  sources: "auto",
});

/** Powered-on TV with nothing playing: idle placeholder, volume-only. */
export const Idle = story({
  type: "custom:fibbers-media",
  entity: "media_player.television",
  name: "Television",
});

/** Favourites grid: preset tiles that call play_media on tap. */
export const Favourites = story({
  type: "custom:fibbers-media",
  entity: "media_player.kitchen",
  name: "Kitchen",
  favourites: [
    {
      name: "Night Waves",
      media_content_id: "Night Waves",
      icon: "solar:headphones-round-bold-duotone",
    },
    {
      name: "Radio Two",
      media_content_id: "Radio Two",
      icon: "solar:radio-bold-duotone",
    },
    {
      name: "Jazz Corner",
      media_content_id: "Jazz Corner",
      icon: "solar:music-notes-bold-duotone",
    },
    {
      name: "Old Town Radio",
      media_content_id: "Old Town Radio",
      icon: "solar:vinyl-record-bold-duotone",
    },
  ],
});

/** The compact now-playing row for the home view. */
export const Compact = story({
  type: "custom:fibbers-media",
  entity: "media_player.kitchen",
  compact: true,
});

/** Speaker group: a GROUPING player with join/unjoin chips (the hall has joined). */
export const SpeakerGroup = story({
  type: "custom:fibbers-media",
  entity: "media_player.hall",
  name: "Hall",
  group: [
    { name: "Living room", entity: "media_player.living_room" },
    { name: "Kitchen", entity: "media_player.kitchen" },
    { name: "Bedroom", entity: "media_player.bedroom" },
  ],
});

/** Unavailable player: the name with "Offline", nothing to press. */
export const Unavailable = story({
  type: "custom:fibbers-media",
  entity: "media_player.attic",
  name: "Attic",
});

const SPEAKER = {
  type: "custom:fibbers-media",
  entity: "media_player.living_room",
  name: "Living room",
};
const APPLE_TV = {
  type: "custom:fibbers-media",
  entity: "media_player.apple_tv",
  name: "Apple TV",
  compact: true,
};

const buttons = (ctx) =>
  deepAll(ctx.canvasElement, "button").map((b) => b.getAttribute("aria-label"));

/** The speaker of the Music page: the artwork, the name small above what plays, the three
 * buttons and the volume as the big slider. */
export const Speaker = story(SPEAKER, {
  hass: homeHass(),
  play: async (ctx) => {
    await fits("Living room", "Radio One", "Live radio", "25%")(ctx);
    await expect(buttons(ctx)).toEqual([
      "Previous track",
      "Play / pause",
      "Next track",
    ]);
    const [, play] = deepAll(ctx.canvasElement, "button");
    await expect(play.getBoundingClientRect().width).toBe(68);
  },
});

/** Half a column: the artwork and the icon of the volume go, the buttons stay 44 px. */
export const SpeakerNarrow = story(SPEAKER, {
  hass: homeHass(),
  width: 171,
  play: async (ctx) => {
    await fits("Radio One", "25%")(ctx);
    const [previous] = deepAll(ctx.canvasElement, "button");
    await expect(previous.getBoundingClientRect().width).toBe(44);
  },
});

/** `compact: true` while it plays, as on the Home page: what plays, where and how loud, and
 * one button. */
export const CompactPlaying = story(
  { ...SPEAKER, compact: true },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await fits("Radio One", "Living room, volume 25%")(ctx);
      await expect(buttons(ctx)).toEqual(["Play / pause"]);
      const [play] = deepAll(ctx.canvasElement, "button");
      await expect(play.getBoundingClientRect().width).toBe(48);
    },
  },
);

/** Paused, as under "Television": the name, and what waits. */
export const CompactPaused = story(APPLE_TV, {
  hass: homeHass(),
  play: fits("Apple TV", "A film, paused"),
});

/** Off, and nothing it could play or pause: no button. */
export const CompactOff = story(
  { ...APPLE_TV, entity: "media_player.television", name: "Television" },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await fits("Television", "Off")(ctx);
      await expect(buttons(ctx)).toEqual([]);
    },
  },
);

/** Offline: the word in amber, no button. */
export const CompactOffline = story(APPLE_TV, {
  hass: homeHass({ "media_player.apple_tv": { state: "unavailable" } }),
  play: async (ctx) => {
    await fits("Apple TV", "Offline")(ctx);
    await expect(buttons(ctx)).toEqual([]);
  },
});

/** A player that doesn't exist: its id and the option it came from. */
export const CompactWrongId = story(
  { ...APPLE_TV, entity: "media_player.apple_tw" },
  {
    hass: homeHass(),
    play: fits("media_player.apple_tw doesn't exist (option entity)"),
  },
);

/** The row in half a column. */
export const CompactNarrow = story(
  { ...SPEAKER, compact: true },
  {
    hass: homeHass(),
    width: 171,
    play: fits("Radio One", "volume 25%"),
  },
);
