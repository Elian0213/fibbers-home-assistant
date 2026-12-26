import { html, render } from "lit";
import { expect, waitFor } from "storybook/test";

import { openMotion } from "../../src/cards/sensors/motion-window.ts";
import { updateWindow } from "../../src/foundation/window.ts";
import { MOTION, MOTION_LIGHT, tilesHass } from "../src/home/tiles.js";
import { closeDialog, deepAll, deepText, press } from "../src/shows.js";
import { inEnglish, previewLanguage } from "../src/story.js";

export default {
  title: "Windows/Motion",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The window of a motion sensor: how often it saw something in each hour of today, the last times, and a switch for what belongs to it (`related`). Invented household.",
      },
    },
  },
  // The window stays open for the accessibility test; the next story starts without.
  beforeEach: () => closeDialog,
};

const HISTORY = "history/history_during_period";

const dialog = () => deepAll(document.body, "[role=dialog]");
const dialogText = () => dialog().map(deepText).join(" ").replace(/\s+/g, " ");
const inDialog = (selector) => dialog().flatMap((el) => deepAll(el, selector));
const says = (...texts) =>
  waitFor(() => {
    const text = dialogText();
    texts.forEach((part) => expect(text).toContain(part));
  });
const switches = () => inDialog("[role=switch]");

/** A button that opens the window, as a row of the More page does. */
const opened = (options, look, related = [MOTION_LIGHT]) => ({
  render: (_args, ctx) => {
    // As the page does for a card: the language and the theme of the toolbar.
    const dressed = (plain) => ({
      ...plain,
      locale: { ...plain.locale, language: previewLanguage() },
      themes: { darkMode: ctx.globals.theme !== "light" },
    });
    const hass = dressed(
      tilesHass({
        ...options,
        onChange: (next) => updateWindow(dressed(next)),
      }),
    );
    const column = document.createElement("div");
    column.style.width = "390px";
    render(
      html`<button
        type="button"
        style="min-height:48px;padding:0 16px;border:1px solid var(--color-line, #333e41);border-radius:14px;background:none;color:inherit;font:inherit;cursor:pointer"
        @click=${() => openMotion(hass, MOTION, related)}
      >
        ${hass.states[MOTION]?.attributes.friendly_name ?? MOTION}
      </button>`,
      column,
    );
    return column;
  },
  ...inEnglish(async (ctx) => {
    await press(ctx.canvasElement, "Kitchen motion");
    await look(ctx);
  }),
});

/** 34 times today, the last three, and the light that goes on with it. */
export const Filled = opened({}, async () => {
  await says(
    "Kitchen motion",
    "Clear",
    "Today",
    "34 times",
    "Now",
    "Last times",
    "Light on when I walk in",
  );
  expect(inDialog("ul li")).toHaveLength(3);
  expect(switches()).toHaveLength(1);
  expect(switches()[0]).toHaveAccessibleName("Light on when I walk in");
  expect(switches()[0]).toHaveAttribute("aria-checked", "true");
});

/** The switch turns off what belongs to the sensor. */
export const Switches = opened({}, async () => {
  await says("Light on when I walk in");
  switches()[0].click();
  await waitFor(() => {
    expect(switches()[0]).toHaveAttribute("aria-checked", "false");
    expect(switches()[0]).not.toHaveAttribute("aria-busy");
  });
});

/** Once today. */
export const Once = opened(
  {
    answer: {
      [HISTORY]: (msg) => {
        const start = Date.parse(msg.start_time) / 1000;
        return {
          [MOTION]: [
            { s: "off", lu: start },
            { s: "on", lu: start + 1 },
            { s: "off", lu: start + 2 },
          ],
        };
      },
    },
  },
  async () => {
    await says("1 time", "00:00");
    expect(dialogText()).not.toContain("1 times");
    expect(inDialog("ul li")).toHaveLength(1);
  },
);

/** A 12-hour clock in the profile: midnight is "12:00 AM", and no time has a zero in front. */
export const OnceTwelveHours = opened(
  {
    clock: "12",
    answer: {
      [HISTORY]: (msg) => {
        const start = Date.parse(msg.start_time) / 1000;
        return {
          [MOTION]: [
            { s: "off", lu: start },
            { s: "on", lu: start + 1 },
            { s: "off", lu: start + 2 },
          ],
        };
      },
    },
  },
  async () => {
    await says("1 time", "12:00 AM");
    expect(dialogText()).not.toMatch(/\b0\d:\d\d/);
    expect(dialogText()).not.toContain("1 times");
    expect(inDialog("ul li")).toHaveLength(1);
  },
);

/** Nothing seen today: the words, and the switch is still there. */
export const NoMotion = opened(
  { answer: { [HISTORY]: () => ({}) } },
  async () => {
    await says("No motion today", "Light on when I walk in");
    expect(switches()).toHaveLength(1);
  },
);

/** Without `related` there is no switch. */
export const NoRelated = opened(
  {},
  async () => {
    await says("34 times", "Last times");
    expect(switches()).toHaveLength(0);
  },
  [],
);

/** What belongs to it is offline: the word, no switch. A wrong id says so. */
export const RelatedGone = opened(
  {
    change: {
      [MOTION_LIGHT]: {
        state: "unavailable",
        attributes: { friendly_name: "Light on when I walk in" },
      },
    },
  },
  async () => {
    await says(
      "Light on when I walk in",
      "Offline",
      "input_boolean.kitchen_motion_lihgt doesn't exist (option related)",
    );
    expect(switches()).toHaveLength(0);
  },
  [MOTION_LIGHT, "input_boolean.kitchen_motion_lihgt"],
);

/** Still asking. */
export const Loading = opened(
  { answer: { [HISTORY]: () => new Promise(() => {}) } },
  async () => {
    await waitFor(() =>
      expect(inDialog("[role=status][aria-busy=true]")).toHaveLength(1),
    );
  },
);

/** It couldn't be loaded; the button asks again. */
export const Failed = (() => {
  let fails = true;
  const real = tilesHass();
  return opened(
    {
      answer: {
        [HISTORY]: (msg) =>
          fails ? Promise.reject(new Error("timeout")) : real.callWS(msg),
      },
    },
    async () => {
      await says("Couldn't load the history", "Try again");
      fails = false;
      await press(document.body, "Try again");
      await says("34 times");
      fails = true;
    },
  );
})();
