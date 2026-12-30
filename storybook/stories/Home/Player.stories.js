import { expect, waitFor } from "storybook/test";

import { fakeHass } from "../../src/fake-hass.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { renderCard, story } from "../../src/story.js";

export default {
  title: "Cards/Home/Player",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What a player plays, with play, next and the volume; or a row for each player. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

// MediaPlayerEntityFeature: pause 1, set the volume 4, mute 8, previous 16, next 32, steps 1024,
// play 16384, group 524288.
const SPEAKER = 1 + 4 + 8 + 16 + 32 + 1024 + 16384;
const GROUPS = 524288;
const STEPS = 1024;
const PLAYS = 1 + 16384;

const player = (name, state, attributes = {}) => ({
  state,
  attributes: { friendly_name: name, ...attributes },
});
const states = {
  "media_player.living": player("Living room", "playing", {
    supported_features: SPEAKER,
    media_title: "Radio One",
    volume_level: 0.25,
    is_volume_muted: false,
  }),
  "media_player.apple_tv": player("Apple TV", "playing", {
    supported_features: PLAYS,
    device_class: "tv",
    media_content_type: "movie",
    media_title: "A film",
    media_position: 1020,
    media_duration: 3600,
    media_position_updated_at: new Date().toISOString(),
  }),
  "media_player.television": player("Television", "paused", {
    supported_features: PLAYS + STEPS,
    device_class: "tv",
  }),
  "media_player.kitchen": player("Kitchen", "off", {}),
  "media_player.attic": player("Attic", "unavailable"),
  "input_select.station": {
    state: "Radio One",
    attributes: {
      friendly_name: "Radio stations",
      options: ["Radio One", "Radio Two"],
    },
  },
};
const card = (config) => ({ type: "custom:fibbers-player", ...config });
const LIVING = card({ entity: "media_player.living" });

const named = (el, name) =>
  deepAll(el, "button").find((b) => b.ariaLabel === name);
const names = (el) => deepAll(el, "button").map((b) => b.ariaLabel);
const windowText = () =>
  deepAll(document.body, "[role=dialog]").map(deepText).join(" ");

/** A Home Assistant that writes down what it's asked, and does nothing. */
const calls = [];
const listening = (change = {}) => ({
  ...fakeHass({ ...states, ...change }),
  callService: async (domain, service, data) => {
    calls.push([`${domain}.${service}`, data]);
  },
});
const asks = (config, change, look, width = 374) =>
  story(config, {
    hass: listening(change),
    width,
    play: async (ctx) => {
      calls.length = 0;
      await look(ctx);
    },
  });

/** What plays and where, play with previous and next, and the volume. */
export const Full = asks(LIVING, {}, async (ctx) => {
  await fits("Radio One", "Living room", "25%")(ctx);
  expect(names(ctx.canvasElement)).toEqual([
    "Previous",
    "pause",
    "Next",
    "Quieter",
    "Louder",
    "Mute",
  ]);
  named(ctx.canvasElement, "pause").click();
  named(ctx.canvasElement, "Next").click();
  named(ctx.canvasElement, "Mute").click();
  const living = { entity_id: "media_player.living" };
  expect(calls).toEqual([
    ["media_player.media_play_pause", living],
    ["media_player.media_next_track", living],
    ["media_player.volume_mute", { ...living, is_volume_muted: true }],
  ]);
});

/** Quick taps on louder all count. */
export const Louder = asks(LIVING, {}, async (ctx) => {
  await shows("25%")(ctx);
  named(ctx.canvasElement, "Louder").click();
  named(ctx.canvasElement, "Louder").click();
  await shows("35%")(ctx);
  expect(calls.at(-1)).toEqual([
    "media_player.volume_set",
    { entity_id: "media_player.living", volume_level: 0.35 },
  ]);
});

export const Muted = asks(
  LIVING,
  {
    "media_player.living": player("Living room", "playing", {
      ...states["media_player.living"].attributes,
      is_volume_muted: true,
    }),
  },
  async (ctx) => {
    await shows("Muted")(ctx);
    expect(names(ctx.canvasElement)).toContain("Sound on");
  },
);

/** `stations`: previous and next go through a select. */
export const Stations = asks(
  { ...LIVING, stations: "input_select.station" },
  {},
  async (ctx) => {
    await shows("Radio One")(ctx);
    named(ctx.canvasElement, "Next station").click();
    expect(calls).toEqual([
      ["input_select.select_next", { entity_id: "input_select.station" }],
    ]);
  },
);

/** No level: only quieter and louder. */
export const VolumeSteps = asks(
  card({ entity: "media_player.television" }),
  {},
  async (ctx) => {
    await fits("Television", "Paused")(ctx);
    expect(deepAll(ctx.canvasElement, "[role=slider]")).toEqual([]);
    named(ctx.canvasElement, "Louder").click();
    expect(calls).toEqual([
      ["media_player.volume_up", { entity_id: "media_player.television" }],
    ]);
  },
);

/** Speakers that play along, and what can be played. */
export const SpeakersAndFavourites = asks(
  {
    ...LIVING,
    group: [
      "media_player.kitchen",
      { entity: "media_player.attic", name: "Up" },
    ],
    favourites: [
      {
        name: "Jazz",
        media_content_id: "jazz",
        icon: "solar:music-note-bold-duotone",
      },
      { name: "News", media_content_id: "news", media_content_type: "podcast" },
    ],
  },
  {
    "media_player.living": player("Living room", "playing", {
      ...states["media_player.living"].attributes,
      supported_features: SPEAKER + GROUPS,
      group_members: ["media_player.living", "media_player.kitchen"],
    }),
  },
  async (ctx) => {
    await fits("Speakers", "Kitchen", "Up", "Favourites", "Jazz", "News")(ctx);
    const root = ctx.canvasElement;
    await press(root, "Kitchen");
    await press(root, "Up");
    await press(root, "News");
    expect(calls).toEqual([
      ["media_player.unjoin", { entity_id: "media_player.kitchen" }],
      [
        "media_player.join",
        {
          entity_id: "media_player.living",
          group_members: ["media_player.attic"],
        },
      ],
      [
        "media_player.play_media",
        {
          entity_id: "media_player.living",
          media_content_id: "news",
          media_content_type: "podcast",
        },
      ],
    ]);
  },
);

/** One row, as on the home page. The name opens the whole player. */
export const Compact = asks({ ...LIVING, compact: true }, {}, async (ctx) => {
  await fits("Radio One", "Living room, volume 25%")(ctx);
  named(ctx.canvasElement, "Living room: pause").click();
  expect(calls).toHaveLength(1);
  await press(ctx.canvasElement, "Radio One");
  await waitFor(() => expect(windowText()).toContain("25%"));
});

/** The other players, each a row: how long a film still takes, and what is off. */
export const Players = asks(
  card({
    players: [
      "media_player.apple_tv",
      { entity: "media_player.television", name: "TV" },
      "media_player.kitchen",
      "media_player.attic",
      "media_player.garage",
    ],
  }),
  {},
  async (ctx) => {
    await fits(
      "Apple TV",
      "A film, 43 minutes left",
      "TV",
      "Paused",
      "Kitchen",
      "Off",
      "Attic",
      "Offline",
      "media_player.garage doesn't exist (option players)",
    )(ctx);
    expect(names(ctx.canvasElement).filter((name) => name)).toEqual([
      "Apple TV: pause",
      "TV: play",
    ]);
  },
);

/** Off: nothing to press but the name. */
export const Off = asks(
  card({ entity: "media_player.kitchen" }),
  {},
  async (ctx) => {
    await fits("Kitchen", "Off")(ctx);
    expect(deepAll(ctx.canvasElement, "button")).toEqual([]);
  },
);

export const Offline = asks(
  card({ entity: "media_player.attic" }),
  {},
  fits("Attic", "Offline"),
);

export const WrongId = asks(
  card({ entity: "media_player.livin" }),
  {},
  fits("media_player.livin doesn't exist (option entity)"),
);

export const StationsWrongId = asks(
  { ...LIVING, stations: "input_select.stashun" },
  {},
  fits("Radio One", "input_select.stashun doesn't exist (option stations)"),
);

/** A player that hasn't said what it does yet can be used. */
export const NotKnownYet = asks(
  LIVING,
  {
    "media_player.living": player("Living room", "unknown", {
      supported_features: SPEAKER,
      volume_level: 0.25,
    }),
  },
  async (ctx) => {
    await fits("Living room", "25%")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Offline");
    expect(names(ctx.canvasElement)).toContain("Louder");
  },
);

/** Half a column on a phone. */
export const Narrow = asks(LIVING, {}, fits("Radio One", "Living room"), 250);

/** In the editor of Home Assistant nothing opens. */
export const InTheEditor = {
  ...story(LIVING, {
    play: async ({ canvasElement }) => {
      await press(canvasElement, "Radio One");
      expect(document.querySelector("fibbers-window[open]")).toBeNull();
    },
  }),
  render: () => {
    const one = renderCard({ ...LIVING, compact: true }, fakeHass(states));
    one.preview = true;
    return one;
  },
};

/** It plays, and doesn't say what. */
export const PlaysSomething = asks(
  LIVING,
  {
    "media_player.living": player("Living room", "playing", {
      supported_features: SPEAKER,
      volume_level: 0.25,
    }),
  },
  async (ctx) => {
    await fits("Living room", "Playing")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Nothing playing");
  },
);

/** A refused volume is said, with the name the card has for the player. */
export const VolumeRefused = story(
  { ...LIVING, name: "Kitchen speaker" },
  {
    hass: {
      ...fakeHass(states),
      callService: async () => {
        throw new Error("no");
      },
    },
    width: 374,
    play: async (ctx) => {
      await shows("25%")(ctx);
      named(ctx.canvasElement, "Louder").click();
      await waitFor(() =>
        expect(deepText(document.body)).toContain(
          "Kitchen speaker didn't answer",
        ),
      );
      await shows("25%")(ctx);
    },
  },
);
