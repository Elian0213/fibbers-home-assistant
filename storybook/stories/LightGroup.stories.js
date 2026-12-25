import { expect, waitFor } from "storybook/test";

import { lightsHass } from "../src/home/lights.js";
import { closeDialog, deepAll, deepText, fits, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Light Group",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "One lamp or a whole room: the name, how many are on, a switch, and a slider while a light is on. The name opens the room. Invented household.",
      },
    },
  },
};

const group = (name, entity, icon) => ({
  type: "custom:fibbers-light-group",
  entity,
  name,
  icon: `solar:${icon}-bold-duotone`,
});
const phone = (config, play, hass = lightsHass()) =>
  story(config, { hass, width: 374, play });

const sliders = (root) => deepAll(root, "[role=slider]");
const switches = (root) => deepAll(root, "[role=switch]");
const dialogText = () =>
  deepAll(document.body, "[role=dialog]")
    .map(deepText)
    .join(" ")
    .replace(/\s+/g, " ");

/** The whole house: three of its six lamps are on. */
export const AllLights = phone(
  group("All lights", "light.all_lights", "lightbulb-bolt"),
  async (ctx) => {
    await fits("All lights", "3 of 6 on", "57%")(ctx);
    const [bar] = sliders(ctx.canvasElement);
    expect(bar.getBoundingClientRect().height).toBe(48);
    expect(switches(ctx.canvasElement)[0].getAttribute("aria-label")).toBe(
      "All lights",
    );
  },
);

/** A room. */
export const Room = phone(
  group("Living room", "light.living_room", "sofa-2"),
  fits("Living room", "2 of 3 on", "80%"),
);

/** One lamp: "On", and under 25% the number is next to the filled part. */
export const OneLamp = phone(
  group("Kitchen", "light.kitchen", "chef-hat"),
  fits("Kitchen", "On", "10%"),
);

/** Off: the switch, and no slider at all. */
export const Off = phone(group("Hall", "light.hall", "exit"), async (ctx) => {
  await fits("Hall", "Off")(ctx);
  expect(sliders(ctx.canvasElement)).toHaveLength(0);
  expect(switches(ctx.canvasElement)).toHaveLength(1);
  expect(deepText(ctx.canvasElement)).not.toContain("%");
});

/** Offline: the word in amber, no switch and no slider. */
export const Offline = phone(
  group("Bedroom", "light.bedroom", "bed"),
  async (ctx) => {
    await fits("Bedroom", "Offline")(ctx);
    expect(sliders(ctx.canvasElement)).toHaveLength(0);
    expect(switches(ctx.canvasElement)).toHaveLength(0);
  },
);

/** Lamps at different levels, and one of them offline: the slider shows their average. */
export const Mixed = phone(
  group("Living room", "light.living_room", "sofa-2"),
  fits("2 of 3 on", "60%"),
  lightsHass({
    "light.floor_lamp": {
      state: "on",
      attributes: { friendly_name: "Floor lamp", brightness: 102 },
    },
    "light.desk": {
      state: "unavailable",
      attributes: { friendly_name: "Desk" },
    },
  }),
);

/** Without a group: `entities` makes one. */
export const Entities = phone(
  {
    type: "custom:fibbers-light-group",
    name: "Downstairs",
    entities: ["light.kitchen", "light.hall"],
  },
  fits("Downstairs", "1 of 2 on", "10%"),
);

/** As wide as a desktop column. */
export const Desktop = story(
  group("Living room", "light.living_room", "sofa-2"),
  { hass: lightsHass(), width: 500, play: fits("2 of 3 on", "80%") },
);

/** A light that doesn't exist: its id and the option it came from. */
export const WrongId = phone(
  group("Attic", "light.attic", "exit"),
  fits("light.attic doesn't exist (option entity)"),
);

/** The switch turns the room off and the slider goes; on again and it's back. */
export const Switches = phone(
  group("Living room", "light.living_room", "sofa-2"),
  async (ctx) => {
    await fits("2 of 3 on")(ctx);
    const card = ctx.canvasElement.querySelector("fibbers-light-group");
    switches(ctx.canvasElement)[0].click();
    expect(card.hass.calls).toEqual([
      ["light.turn_off", { entity_id: "light.living_room" }],
    ]);
    await waitFor(() => expect(sliders(ctx.canvasElement)).toHaveLength(0));
    await fits("Off")(ctx);
    await waitFor(() =>
      expect(
        switches(ctx.canvasElement)[0].getAttribute("aria-busy"),
      ).toBeNull(),
    );
    switches(ctx.canvasElement)[0].click();
    await fits("3 of 3 on")(ctx);
  },
);

/** The name opens the window of the room. */
export const Opens = phone(
  group("Living room", "light.living_room", "sofa-2"),
  async (ctx) => {
    await press(ctx.canvasElement, "Living room");
    await waitFor(() => expect(dialogText()).toContain("2 of 3 lamps on"));
    await closeDialog();
  },
);
