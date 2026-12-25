/* The TV page of the invented household: the two remotes, and the players as that page
 * shows them. The Music page has the television off; here it is on. */
import { makeHass } from "../hass.js";
import { states as music } from "./music.js";

export const APPS = ["Films", "Series", "Video", "Music", "News", "Sport"];

// MediaPlayerEntityFeature: pause 1, volume 4, mute 8, previous 16, next 32, on 128,
// off 256, source 2048, play 16384.
const PLAYS = 1 + 16 + 32 + 16384;

export const states = {
  "remote.television": {
    state: "on",
    attributes: { friendly_name: "Television" },
  },
  "remote.apple_tv": {
    state: "on",
    attributes: { friendly_name: "Apple TV" },
  },
};

/** The players while the television is on: the patch of the TV page. */
export const TV_ON = {
  "media_player.television": {
    state: "on",
    attributes: {
      friendly_name: "Television",
      device_class: "tv",
      media_title: "Channel 1",
      volume_level: 0.47,
      is_volume_muted: false,
      supported_features: 4 + 8 + 128 + 256,
    },
  },
  "media_player.apple_tv": {
    state: "paused",
    attributes: {
      friendly_name: "Apple TV",
      media_title: "A film",
      media_content_type: "movie",
      source_list: APPS,
      supported_features: PLAYS + 128 + 256 + 2048,
    },
  },
};

/** The registry of Home Assistant: which integration each remote comes from. */
export const hass = {
  entities: {
    "remote.television": { platform: "philips_js" },
    "remote.apple_tv": { platform: "apple_tv" },
  },
};

export const TELEVISION = {
  name: "Television",
  device: "philips",
  entity: "remote.television",
  media_player: "media_player.television",
};
export const APPLE_TV = {
  name: "Apple TV",
  device: "appletv",
  entity: "remote.apple_tv",
  media_player: "media_player.apple_tv",
  sources: "auto",
};
export const SPEAKER = {
  name: "Speaker",
  media_player: "media_player.living_room",
};

/** The remote of the TV page. */
export const REMOTE = {
  type: "custom:fibbers-remote",
  remember: false,
  devices: [TELEVISION, APPLE_TV, SPEAKER],
};

// The remote shows what Home Assistant already has: it asks for nothing.
export const answers = {};

/** A Home Assistant with only the remotes and their players. `patch` changes states. */
export function tvHass(patch = {}) {
  const base = makeHass();
  Object.keys(base.states).forEach((id) => delete base.states[id]);
  const players = Object.fromEntries(
    Object.keys(music)
      .filter((id) => id.startsWith("media_player."))
      .map((id) => [id, music[id]]),
  );
  Object.entries({ ...states, ...players, ...TV_ON, ...patch }).forEach(
    ([id, st]) => {
      base.states[id] = {
        entity_id: id,
        last_changed: "",
        last_updated: "",
        ...JSON.parse(JSON.stringify(st)),
      };
    },
  );
  return { ...base, ...hass };
}
