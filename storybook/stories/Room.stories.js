import { expect, waitFor } from "storybook/test";

import { lightsHass } from "../src/home/lights.js";
import { closeDialog, deepAll, deepText, fits, shows } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Room",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A room as a tile: how many lights are on and how bright, a round button that switches them, and the tile opens the room. Invented household.",
      },
    },
  },
};

const room = (name, entity, icon, more = {}) => ({
  type: "custom:fibbers-room",
  name,
  icon: `solar:${icon}-bold-duotone`,
  entities: [entity],
  ...more,
});
const LIVING = room("Living room", "light.living_room", "sofa-2");
const half = (config, play, hass = lightsHass()) =>
  story(config, { hass, width: 171, play });

const power = (canvasElement) =>
  deepAll(canvasElement, "button[aria-pressed]")[0];
const dialogText = () =>
  deepAll(document.body, "[role=dialog]")
    .map(deepText)
    .join(" ")
    .replace(/\s+/g, " ");

/** A group of three lamps with two of them on: the members are counted, not the group. */
export const Lit = half(LIVING, async (ctx) => {
  await fits("Living room", "2 lights on, 80%")(ctx);
  const button = power(ctx.canvasElement);
  expect(button.getAttribute("aria-pressed")).toBe("true");
  expect(button.getBoundingClientRect().width).toBe(48);
  expect(button.getBoundingClientRect().height).toBe(48);
});

/** One lamp of its own. */
export const OneLamp = half(
  room("Kitchen", "light.kitchen", "chef-hat"),
  fits("Kitchen", "1 light on, 10%"),
);

/** Everything off: normal text, a grey button. */
export const Off = half(room("Hall", "light.hall", "exit"), async (ctx) => {
  await fits("Hall", "Off")(ctx);
  expect(power(ctx.canvasElement).getAttribute("aria-pressed")).toBe("false");
});

/** No lamp can be reached: the word in amber, and no button. */
export const Offline = half(
  room("Bedroom", "light.bedroom", "bed"),
  async (ctx) => {
    await fits("Bedroom", "Offline")(ctx);
    expect(power(ctx.canvasElement)).toBeUndefined();
  },
);

/** Lamps that are only on or off: no percentage. */
export const NoLevel = half(
  LIVING,
  fits("2 lights on"),
  lightsHass({
    "light.floor_lamp": { state: "on", attributes: {} },
    "light.tv_strip": { state: "on", attributes: {} },
  }),
);

/** With the temperature and the humidity of the room under it. */
export const Climate = half(
  room("Living room", "light.living_room", "sofa-2", {
    temperature_entity: "sensor.living_room_temperature",
    humidity_entity: "sensor.living_room_humidity",
  }),
  fits("2 lights on, 80%", "20.4°", "54%"),
  lightsHass({
    "sensor.living_room_temperature": { state: "20.4", attributes: {} },
    "sensor.living_room_humidity": { state: "54", attributes: {} },
  }),
);

/** A name of two long words still fits in half a column. */
export const LongName = half(
  room("Conservatory upstairs", "light.hall", "exit"),
  fits("Conservatory upstairs", "Off"),
);

/** In a whole column. */
export const Wide = story(LIVING, {
  hass: lightsHass(),
  play: shows("Living room", "2 lights on, 80%"),
});

/** A light that doesn't exist: its id and the option it came from. */
export const WrongId = half(
  room("Attic", "light.attic", "exit"),
  fits("light.attic doesn't exist (option entities)"),
);

/** The round button switches every lamp of the room. */
export const Switches = half(LIVING, async (ctx) => {
  await shows("2 lights on, 80%")(ctx);
  const card = ctx.canvasElement.querySelector("fibbers-room");
  power(ctx.canvasElement).click();
  expect(card.hass.calls).toEqual([
    ["light.turn_off", { entity_id: ["light.living_room"] }],
  ]);
  await shows("Off")(ctx);
  power(ctx.canvasElement).click();
  await shows("3 lights on")(ctx);
});

/** The tile opens the window of the room. */
export const Opens = half(LIVING, async (ctx) => {
  await shows("2 lights on, 80%")(ctx);
  deepAll(ctx.canvasElement, "button:not([aria-pressed])")[0].click();
  await waitFor(() => {
    const text = dialogText();
    ["Living room", "2 of 3 lamps on", "Floor lamp", "Turn all off"].forEach(
      (part) => expect(text).toContain(part),
    );
  });
  await closeDialog();
});
