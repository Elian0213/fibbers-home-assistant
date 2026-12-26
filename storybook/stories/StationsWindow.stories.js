import { expect, waitFor } from "storybook/test";

import { openStations } from "../../src/cards/inputs/stations-window.ts";
import { homeHass } from "../src/home-pages.js";
import { deepAll, deepText, press, shows } from "../src/shows.js";
import { inEnglish, previewLanguage, story } from "../src/story.js";

// The last stories open the window from this file and not from a card: that is a second
// window element on the page.
const dialog = () =>
  [...document.querySelectorAll("fibbers-window")].find((w) => w.open);
const closeAll = async () => {
  while (dialog()) {
    const wentBack = new Promise((done) => {
      window.addEventListener("popstate", done, { once: true });
    });
    dialog().close();
    await wentBack;
  }
};

export default {
  title: "Cards/Inputs & Controls/Stations window",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'The window "All 18" of fibbers-select opens: every option as a row, the one that is picked marked, ten at a time. A tap picks it. With `player` the mark says "Playing" while that speaker plays. Invented household.',
      },
    },
  },
  beforeEach: () => closeAll,
};

const RADIO = {
  type: "custom:fibbers-select",
  entity: "input_select.radio_station",
  mode: "chips",
  chips_max: 5,
  header: false,
};
const WITH_SPEAKER = { ...RADIO, player: "media_player.living_room" };

const inWindow = (...texts) =>
  shows(...texts)({ canvasElement: document.body });
const rows = () => deepAll(dialog(), "li button");

/** The first ten, and the rest behind the button at the bottom. The speaker of `player` plays, so
 * the chosen one says "Playing". */
export const Open = story(WITH_SPEAKER, {
  hass: homeHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "All 18");
    await inWindow("Radio stations", "18 stations", "Rock Yard", "Show 8 more");
    await expect(rows()).toHaveLength(10);
    await expect(rows()[0].textContent).toContain("Playing");
    await expect(rows()[0].textContent).not.toContain("Chosen");
    await expect(rows()[1].textContent).not.toContain("Playing");
    await expect(rows()[0]).toHaveAttribute("aria-pressed", "true");
    await expect(rows()[0].querySelector("svg")).not.toBeNull();
    await expect(deepText(dialog())).not.toContain("Soul Street");
  },
});

const chosenOnly = (config, patch) =>
  story(config, {
    hass: homeHass(patch),
    play: async (ctx) => {
      await press(ctx.canvasElement, "All 18");
      await inWindow("Radio stations");
      await expect(rows()[0].textContent).toContain("Chosen");
      await expect(rows()[0]).toHaveAttribute("aria-pressed", "true");
      await expect(rows()[0].querySelector("svg")).not.toBeNull();
      await expect(deepText(dialog()).toLowerCase()).not.toContain("playing");
    },
  });

/** The speaker is off: the chosen station is marked, and nothing says it plays. */
export const NotPlaying = chosenOnly(WITH_SPEAKER, {
  "media_player.living_room": { state: "off" },
});

/** The speaker is paused. */
export const Paused = chosenOnly(WITH_SPEAKER, {
  "media_player.living_room": { state: "paused" },
});

/** The speaker doesn't answer. */
export const SpeakerNotAvailable = chosenOnly(WITH_SPEAKER, {
  "media_player.living_room": { state: "unavailable" },
});

/** A `player` that doesn't exist. */
export const WrongSpeaker = chosenOnly(
  { ...RADIO, player: "media_player.living_rum" },
  {},
);

/** Without `player` the window doesn't know a speaker, also while one plays. */
export const NoSpeaker = chosenOnly(RADIO, {});

/** "Show 8 more" shows the rest, and goes. */
export const ShowMore = story(RADIO, {
  hass: homeHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "All 18");
    await press(dialog(), "Show 8 more");
    await inWindow("Kids Corner");
    await expect(rows()).toHaveLength(18);
    await expect(deepText(dialog())).not.toContain("Show");
  },
});

/** A tap picks the station: the mark moves, in the window and on the page. */
export const Pick = (() => {
  const hass = homeHass();
  return story(RADIO, {
    hass,
    play: async (ctx) => {
      await press(ctx.canvasElement, "All 18");
      await press(dialog(), "Jazz Corner");
      await waitFor(() =>
        expect(rows()[2]).toHaveAttribute("aria-pressed", "true"),
      );
      await expect(hass.states["input_select.radio_station"].state).toBe(
        "Jazz Corner",
      );
      await expect(rows()[0].textContent).not.toContain("Chosen");
      await expect(rows()[2].textContent).toContain("Chosen");
      const [picked] = deepAll(ctx.canvasElement, "button[aria-pressed=true]");
      await expect(picked.textContent).toContain("Jazz Corner");
    },
  });
})();

// The window by itself, for what the card never opens it with.
const opened = (entity, patch, play) => ({
  render: (_, ctx) => {
    const open = document.createElement("button");
    open.type = "button";
    open.textContent = "Open";
    open.style.cssText = "min-height:48px;padding:0 16px";
    open.addEventListener("click", () => {
      const language = previewLanguage();
      openStations(
        {
          ...homeHass(patch),
          locale: { language },
          themes: { darkMode: ctx.globals.theme !== "light" },
        },
        entity,
      );
    });
    return open;
  },
  ...inEnglish(async (ctx) => {
    await press(ctx.canvasElement, "Open");
    await play();
  }),
});

/** One station: the line says so, and there is no button at the bottom. */
export const One = opened(
  "input_select.radio_station",
  {
    "input_select.radio_station": {
      state: "Radio One",
      attributes: { friendly_name: "Radio stations", options: ["Radio One"] },
    },
  },
  async () => {
    await inWindow("Radio stations", "1 station", "Radio One", "Chosen");
    await expect(deepText(dialog())).not.toContain("Show");
  },
);

/** A helper without options. */
export const NoStations = opened(
  "input_select.radio_station",
  {
    "input_select.radio_station": {
      state: "",
      attributes: { friendly_name: "Radio stations", options: [] },
    },
  },
  () => inWindow("Radio stations", "0 stations", "No stations"),
);

/** The helper doesn't answer. */
export const NotAvailable = opened(
  "input_select.radio_station",
  { "input_select.radio_station": { state: "unavailable" } },
  () => inWindow("Radio stations", "Not available"),
);

/** A helper that doesn't exist: its id and the option it came from. */
export const WrongId = opened("input_select.radio_stashun", {}, () =>
  inWindow("input_select.radio_stashun doesn't exist (option entity)"),
);
