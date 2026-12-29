import { expect, waitFor } from "storybook/test";

import { fakeHass } from "../../src/fake-hass.js";
import { lightsHass } from "../../src/home/lights.js";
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
  title: "Cards/Home/Light",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A lamp, a room or the whole house: a switch, a slider and the light window. Invented household.",
      },
    },
  },
};

const light = (config) => ({ type: "custom:fibbers-light", ...config });
const LIVING = light({ entity: "light.living_room" });
const small = (config) => light({ size: "small", ...config });
const lamp = (name, state, attributes = {}) => ({
  state,
  attributes: { friendly_name: name, ...attributes },
});

const sliders = (root) => deepAll(root, "[role=slider]");
const control = (root) => deepAll(root, "[role=switch]")[0];

/** A room: how many lamps are on and how bright. */
export const Room = story(LIVING, {
  hass: lightsHass(),
  play: async (ctx) => {
    await fits("Living room", "2 of 3 on, 80%")(ctx);
    expect(sliders(ctx.canvasElement).map((bar) => bar.ariaLabel)).toEqual([
      "Brightness of Living room",
    ]);
  },
});

/** The switch: any lamp on is all off. The slider stays, empty. */
export const SwitchesOff = story(LIVING, {
  hass: lightsHass(),
  play: async (ctx) => {
    await shows("2 of 3 on")(ctx);
    control(ctx.canvasElement).click();
    await waitFor(() =>
      expect(control(ctx.canvasElement).ariaChecked).toBe("false"),
    );
    expect(sliders(ctx.canvasElement)[0].ariaValueText).toBe("Off");
  },
});

/** From off the slider turns it on. */
export const SlidesOn = story(light({ entity: "light.hall" }), {
  hass: lightsHass(),
  play: async (ctx) => {
    await fits("Hall", "Off")(ctx);
    const [bar] = sliders(ctx.canvasElement);
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
    await waitFor(() =>
      expect(control(ctx.canvasElement).ariaChecked).toBe("true"),
    );
    await shows("100%")(ctx);
  },
});

/** One lamp says how bright it is. */
export const OneLamp = story(light({ entity: "light.kitchen" }), {
  hass: lightsHass(),
  play: async (ctx) => {
    await fits("Kitchen", "10%")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("of 1");
  },
});

/** A lamp that is only on or off has no slider. */
export const OnlyASwitch = story(light({ entity: "light.shed" }), {
  hass: fakeHass({
    "light.shed": lamp("Shed", "on", { supported_color_modes: ["onoff"] }),
  }),
  play: async (ctx) => {
    await fits("Shed", "On")(ctx);
    expect(sliders(ctx.canvasElement)).toEqual([]);
  },
});

/** The name opens the window. */
export const OpensTheWindow = story(LIVING, {
  hass: lightsHass(),
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Living room");
    await waitFor(() =>
      expect(
        deepAll(document.body, "[role=dialog]").map(deepText).join(" "),
      ).toContain("Floor lamp"),
    );
    await closeDialog();
  },
});

const calls = [];
const listening = () => ({
  ...fakeHass({
    "light.a": lamp("A", "on", { brightness: 128 }),
    "light.b": lamp("B", "unavailable"),
  }),
  callService: async (...call) => calls.push(call),
});

/** Lamps by name: one that is offline isn't called, and doesn't count for the level. */
export const Entities = story(
  light({ name: "Both", entities: ["light.a", "light.b"] }),
  {
    hass: listening(),
    play: async (ctx) => {
      calls.length = 0;
      await fits("Both", "1 of 2 on, 50%")(ctx);
      control(ctx.canvasElement).click();
      expect(calls).toEqual([
        ["light", "turn_off", { entity_id: ["light.a"] }],
      ]);
    },
  },
);

/** Every lamp of an area, with the name of the area and what its sensors say. */
export const Area = story(
  light({
    area: "study",
    temperature_entity: "sensor.temperature",
    humidity_entity: "sensor.humidity",
  }),
  {
    hass: {
      ...fakeHass({
        "light.a": lamp("A", "on", { brightness: 255 }),
        "light.b": lamp("B", "off"),
        "light.elsewhere": lamp("Elsewhere", "on"),
        "sensor.temperature": { state: "21.4" },
        "sensor.humidity": { state: "53.6" },
      }),
      entities: {
        "light.a": { area_id: "study" },
        "light.b": { area_id: "study" },
      },
      areas: { study: { area_id: "study", name: "Study" } },
    },
    play: fits("Study", "1 of 2 on, 100%, 21.4°, 54%"),
  },
);

/** An area without lamps. */
export const EmptyArea = story(light({ area: "attic", name: "Attic" }), {
  hass: fakeHass({}),
  play: fits("Attic", "No lamps here"),
});

export const Offline = story(light({ entity: "light.bedroom" }), {
  hass: lightsHass(),
  play: async (ctx) => {
    await fits("Bedroom", "Offline")(ctx);
    expect(control(ctx.canvasElement)).toBeUndefined();
    expect(sliders(ctx.canvasElement)).toEqual([]);
  },
});

export const WrongId = story(light({ entity: "light.living_rom" }), {
  hass: lightsHass(),
  play: fits("light.living_rom doesn't exist (option entity)"),
});

/** `size: small`, two beside each other on a phone. */
export const Small = {
  ...story(small({ entity: "light.living_room" }), {
    play: async (ctx) => {
      await fits("Living room", "2 of 3 on, 80%", "Bedroom", "Offline")(ctx);
      expect(sliders(ctx.canvasElement)).toEqual([]);
      const heights = [
        ...ctx.canvasElement.querySelectorAll("fibbers-light"),
      ].map((card) => card.getBoundingClientRect().height);
      expect(new Set(heights)).toEqual(new Set([120]));
    },
  }),
  render: () => {
    const page = document.createElement("div");
    page.style.cssText =
      "display:grid;grid-template-columns:1fr 1fr;gap:8px;width:374px";
    page.append(
      ...["living_room", "kitchen", "hall", "bedroom"].map((id) =>
        renderCard(small({ entity: `light.${id}` }), lightsHass()),
      ),
    );
    return page;
  },
};

/** The name of a small one opens the window too. */
export const SmallOpens = story(small({ entity: "light.living_room" }), {
  hass: lightsHass(),
  width: 183,
  play: OpensTheWindow.play,
});

/** On the narrowest phone, with a long name. */
export const Narrow = story(
  light({ entity: "light.living_room", name: "The guest room upstairs" }),
  {
    hass: lightsHass(),
    width: 304,
    play: fits("The guest room upstairs", "2 of 3 on, 80%"),
  },
);

/** Holding the slider still opens the window, and leaves the level as it is. */
export const HoldingOpens = story(LIVING, {
  hass: lightsHass(),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(sliders(canvasElement)).toHaveLength(1));
    const [bar] = sliders(canvasElement);
    const { left, top, width } = bar.getBoundingClientRect();
    bar.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 1,
        button: 0,
        clientX: left + width / 4,
        clientY: top + 10,
      }),
    );
    await waitFor(
      () => expect(document.querySelector("fibbers-window[open]")).toBeTruthy(),
      { timeout: 3000 },
    );
    expect(bar.ariaValueText).toBe("80%");
    await closeDialog();
  },
});

/** A lamp of the area that Home Assistant has no state of isn't counted. */
export const AreaWithAGhost = story(light({ area: "study", name: "Study" }), {
  hass: {
    ...fakeHass({ "light.a": lamp("A", "on", { brightness: 255 }) }),
    entities: {
      "light.a": { area_id: "study" },
      "light.gone": { area_id: "study" },
    },
  },
  play: fits("Study", "100%"),
});
