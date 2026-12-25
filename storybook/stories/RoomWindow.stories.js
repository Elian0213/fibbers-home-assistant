import { expect, waitFor } from "storybook/test";

import { lightsHass } from "../src/home/lights.js";
import { closeDialog, deepAll, deepText, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Windows/Room",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The window of a room: a slider for all of it, a switch per lamp, its scenes, and one button that turns everything off. Invented household.",
      },
    },
  },
};

const group = (name, entity, more = {}) => ({
  type: "custom:fibbers-light-group",
  entity,
  name,
  ...more,
});
const LIVING = group("Living room", "light.living_room");

const dialog = () => deepAll(document.body, "[role=dialog]");
const dialogText = () => dialog().map(deepText).join(" ").replace(/\s+/g, " ");
const inDialog = (selector) => dialog().flatMap((el) => deepAll(el, selector));
const switches = () => inDialog("[role=switch]");
const checked = () => switches().map((el) => el.getAttribute("aria-checked"));
const headings = () => inDialog("h3").map((el) => deepText(el).trim());
const scenes = () => inDialog("button[aria-pressed]");
const pressed = () =>
  scenes()
    .filter((el) => el.getAttribute("aria-pressed") === "true")
    .map((el) => deepText(el).trim());
const button = (text) =>
  inDialog("button").find((el) => deepText(el).includes(text));
const has = (...parts) =>
  waitFor(() => {
    const text = dialogText();
    parts.forEach((part) => expect(text).toContain(part));
  });

/** Open the window from the name on its card, look, and close it again. */
const opened = (config, look, hass = lightsHass()) =>
  story(config, {
    hass,
    width: 390,
    play: async (ctx) => {
      await press(ctx.canvasElement, config.name);
      await look(ctx);
      await closeDialog();
    },
  });

/** Filled: the slider, a row per lamp with its level, and the scenes of the room. */
export const Filled = opened(LIVING, async () => {
  await has("Living room", "2 of 3 lamps on", "80%", "Turn all off");
  expect(headings()).toEqual(["Lamps", "Scenes"]);
  expect(switches().map((el) => el.getAttribute("aria-label"))).toEqual([
    "Floor lamp",
    "TV strip",
    "Desk",
  ]);
  expect(checked()).toEqual(["true", "true", "false"]);
  const [bar] = inDialog("[role=slider]");
  expect(bar.getAttribute("aria-valuenow")).toBe("80");
  expect(scenes().map((el) => deepText(el).trim())).toEqual([
    "Focus",
    "Night light",
    "Read",
    "Relax",
  ]);
  expect(pressed()).toEqual(["Relax"]);
  expect(dialogText()).not.toContain("All 4");
});

/** A switch asks Home Assistant for that one lamp. */
export const Switched = opened(LIVING, async ({ canvasElement }) => {
  await has("2 of 3 lamps on");
  const card = canvasElement.querySelector("fibbers-light-group");
  switches()[2].click();
  expect(card.hass.calls).toEqual([
    ["homeassistant.toggle", { entity_id: "light.desk" }],
  ]);
  await waitFor(() => expect(checked()).toEqual(["true", "true", "true"]));
});

/** The button at the bottom turns every lamp off; after that it has nothing to do. */
export const AllOff = opened(LIVING, async ({ canvasElement }) => {
  await has("Turn all off");
  const card = canvasElement.querySelector("fibbers-light-group");
  button("Turn all off").click();
  expect(card.hass.calls).toEqual([
    ["light.turn_off", { entity_id: "light.living_room" }],
  ]);
  await waitFor(() => expect(checked()).toEqual(["false", "false", "false"]));
  await waitFor(() => expect(button("Turn all off").disabled).toBe(true));
});

/** A scene turns on, and is the one that's marked from then on. */
export const Scene = opened(LIVING, async ({ canvasElement }) => {
  await has("Scenes");
  const card = canvasElement.querySelector("fibbers-light-group");
  button("Read").click();
  expect(card.hass.calls).toEqual([
    ["scene.turn_on", { entity_id: "scene.read" }],
  ]);
  await waitFor(() => expect(pressed()).toEqual(["Read"]));
});

/** Scenes from the card, in its order: four, and a button for the rest. */
export const OwnScenes = opened(
  group("Living room", "light.living_room", {
    scenes: [
      "scene.relax",
      "scene.read",
      "scene.focus",
      "scene.night_light",
      "scene.films",
      "scene.cozy_fire",
    ],
  }),
  async () => {
    await has("All 6");
    expect(scenes().map((el) => deepText(el).trim())).toEqual([
      "Relax",
      "Read",
      "Focus",
      "Night light",
    ]);
    expect(pressed()).toEqual([]);
    button("All 6").click();
    await waitFor(() => expect(scenes()).toHaveLength(6));
    expect(pressed()).toEqual(["Cozy fire"]);
    expect(dialogText()).not.toContain("All 6");
  },
);

/** One lamp as a room of its own: its level under the name, and no scenes in its area. */
export const OneLamp = opened(group("Kitchen", "light.kitchen"), async () => {
  await has("Kitchen", "10%", "Lamps", "Turn all off");
  expect(headings()).toEqual(["Lamps"]);
  expect(switches()).toHaveLength(1);
});

/** Everything off: the slider is at 0% and turns the room on. */
export const Off = opened(group("Hall", "light.hall"), async () => {
  await has("Hall", "Off", "0%");
  expect(checked()).toEqual(["false"]);
  expect(button("Turn all off").disabled).toBe(true);
});

/** Offline: the word in amber, no slider, no switch and no button. */
export const Offline = opened(group("Bedroom", "light.bedroom"), async () => {
  await has("Bedroom", "Offline");
  expect(inDialog("[role=slider]")).toHaveLength(0);
  expect(switches()).toHaveLength(0);
  expect(button("Turn all off")).toBeUndefined();
});

/** One of the lamps is offline: the others keep their switch. */
export const OneOffline = opened(
  LIVING,
  async () => {
    await has("2 of 3 lamps on", "Offline");
    expect(switches().map((el) => el.getAttribute("aria-label"))).toEqual([
      "Floor lamp",
      "TV strip",
    ]);
  },
  lightsHass({
    "light.desk": {
      state: "unavailable",
      attributes: { friendly_name: "Desk" },
    },
  }),
);

/** No lamps at all: it says so. */
export const NoLamps = opened(
  { type: "custom:fibbers-light-group", name: "Attic", entities: [] },
  async () => {
    await has("Attic", "No lamps here");
    expect(switches()).toHaveLength(0);
  },
);

/** The line under the title counts again when a lamp is switched off in the window. */
export const LineFollows = opened(LIVING, async () => {
  await has("2 of 3 lamps on");
  switches()[0].click();
  await has("1 of 3 lamps on");
  expect(dialogText()).not.toContain("2 of 3 lamps on");
});
