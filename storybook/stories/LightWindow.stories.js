import { expect, waitFor } from "storybook/test";

import { fakeHass } from "../src/fake-hass.js";
import { lightsHass } from "../src/home/lights.js";
import { closeDialog, deepAll, deepText, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Windows/Light",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The light window: the wheel, the brightness, the saved colors and the scenes, for one lamp or for a room. Invented household.",
      },
    },
  },
  // The window stays open for the accessibility test; the next story starts without.
  beforeEach: () => {
    localStorage.removeItem("fibbers:light-favourites");
    return closeDialog;
  },
};

const dialog = () => deepAll(document.body, "[role=dialog]");
const text = () => dialog().map(deepText).join(" ").replace(/\s+/g, " ");
const inside = (selector) => dialog().flatMap((el) => deepAll(el, selector));
const says = (...parts) =>
  waitFor(() => parts.forEach((part) => expect(text()).toContain(part)));
const wheel = () => inside('[role=slider][aria-label*="arrow keys"]')[0];
const markers = () => inside(".marker");
const named = (name) => inside("button").find((b) => b.ariaLabel === name);
const choose = (name) =>
  inside("[role=group] button")
    .find((b) => deepText(b).trim() === name)
    .click();
const keys = (key) =>
  wheel().dispatchEvent(new KeyboardEvent("keydown", { key }));

const SHADES = ["color_temp", "hs"];
const lamp = (name, state, attributes = {}) => ({
  state,
  attributes: {
    friendly_name: name,
    supported_color_modes: SHADES,
    min_color_temp_kelvin: 2200,
    max_color_temp_kelvin: 6500,
    ...attributes,
  },
});
const white = (k, brightness = 204) => ({
  color_mode: "color_temp",
  color_temp_kelvin: k,
  brightness,
});
const color = (h, s) => ({
  color_mode: "hs",
  hs_color: [h, s],
  brightness: 204,
});
const ROOM = {
  "light.living_room": {
    state: "on",
    attributes: {
      friendly_name: "Living room",
      entity_id: ["light.floor", "light.strip", "light.desk"],
    },
  },
  "light.floor": lamp("Floor lamp", "on", white(2700)),
  "light.strip": lamp("TV strip", "on", color(262, 60)),
  "light.desk": lamp("Desk", "off"),
};

/** Open the window from its card, and look. */
const opened = (states, entity, look, more = {}) => {
  const hass = typeof states === "function" ? states() : fakeHass(states);
  return story(
    { type: "custom:fibbers-light", entity, ...more },
    {
      hass,
      width: 390,
      play: async (ctx) => {
        await press(
          ctx.canvasElement,
          hass.states[entity].attributes.friendly_name,
        );
        await look(ctx);
      },
    },
  );
};
const one = (state, look) => opened({ "light.one": state }, "light.one", look);

/** A room: a marker per color, and all lamps at once. */
export const Room = opened(ROOM, "light.living_room", async () => {
  await says("Living room", "2 of 3 lamps on", "Different colors", "80%");
  expect(markers().map((m) => m.textContent.trim())).toEqual(["F", "T"]);
});

/** One lamp of it: the wheel and the slider are about that one. */
export const OneOfARoom = opened(ROOM, "light.living_room", async () => {
  await says("Different colors");
  choose("Floor lamp");
  await says("Warm white 2700 K");
  expect(markers()).toHaveLength(1);
  choose("Desk");
  await says("Touch the wheel to turn it on.");
});

/** A saved color goes to every lamp that is chosen. They share a marker then. */
export const SavedForAll = opened(ROOM, "light.living_room", async () => {
  await says("Different colors");
  named("Neutral white 4000 K").click();
  await says("3 of 3 lamps on", "Neutral white 4000 K");
  expect(markers()).toHaveLength(1);
});

/** Keep a color, and forget one by holding it. */
export const SavesAColor = one(
  lamp("Reading lamp", "on", color(120, 80)),
  async () => {
    await says("Green");
    expect(named("Green")).toBeUndefined();
    named("Save this color").click();
    await waitFor(() => expect(named("Green").ariaPressed).toBe("true"));
    named("Green").dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, button: 0 }),
    );
    await waitFor(() => expect(named("Green")).toBeUndefined(), {
      timeout: 3000,
    });
  },
);

/** The saved colors are in an input_text, for every device in the house. */
export const SharedColors = opened(
  {
    "light.one": lamp("Reading lamp", "on", color(120, 80)),
    "input_text.fibbers_light_favourites": { state: "[[2700],[240,90]]" },
  },
  "light.one",
  async () => {
    await says("Saved colors");
    expect(named("Blue")).toBeTruthy();
    expect(named("Neutral white 4000 K")).toBeUndefined();
  },
);

/** The arrow keys change the color. */
export const Keys = one(lamp("Reading lamp", "on", white(3000)), async () => {
  await says("3000 K");
  keys("ArrowRight");
  keys("ArrowRight");
  await says("3200 K");
});

/** Off: a touch of the wheel turns it on. */
export const Off = one(lamp("Hall lamp", "off"), async () => {
  await says("Hall lamp", "Off", "Touch the wheel to turn it on.");
  expect(markers()).toEqual([]);
  keys("ArrowRight");
  await says("Warm white");
});

/** A lamp with only white: no ring, and no colors to choose. */
export const White = one(
  lamp("Kitchen strip", "on", {
    supported_color_modes: ["color_temp"],
    ...white(2900, 26),
  }),
  async () => {
    await says("Kitchen strip", "On, 10%", "Warm white 2900 K");
    // One line under the title, without room around it.
    expect(inside(".words p")[0].getBoundingClientRect().height).toBe(20);
    // Warm at the edge of the wheel, where a color lamp has the ring.
    expect(markers()[0].style.left).toMatch(/^2\d/);
    expect(named("Blue")).toBeUndefined();
  },
);

/** A lamp that can only dim has no wheel. */
export const OnlyDims = one(
  lamp("Attic", "on", {
    supported_color_modes: ["brightness"],
    brightness: 128,
  }),
  async () => {
    await says("Attic", "On, 50%");
    expect(wheel()).toBeUndefined();
    expect(text()).not.toContain("Saved colors");
  },
);

export const Offline = one(lamp("Bedroom lamp", "unavailable"), async () => {
  await says("Offline", "This lamp does not answer.");
  expect(wheel().ariaDisabled).toBe("true");
  expect(inside("[role=switch]")).toEqual([]);
});

/** The scenes of the room: four, and a button for the rest. The last one is marked. */
export const Scenes = opened(lightsHass, "light.living_room", async () => {
  await says("Scenes", "Relax", "Read", "Focus", "Night light");
  await press(dialog()[0], "Read");
  await waitFor(() =>
    expect(
      inside("section button[aria-pressed=true]").map((b) =>
        deepText(b).trim(),
      ),
    ).toEqual(["Read"]),
  );
});

/** Scenes from the card, in its order. */
export const OwnScenes = opened(
  lightsHass,
  "light.living_room",
  async () => {
    await says("Ocean", "Sunset", "All 5");
    expect(text()).not.toContain("Party");
    await press(dialog()[0], "All 5");
    await says("Party");
  },
  {
    scenes: ["ocean", "sunset", "bright", "films", "party"].map(
      (name) => `scene.${name}`,
    ),
  },
);

/** A Home Assistant that writes down what it's asked, and does nothing. */
const listening = (states) => {
  const calls = [];
  return {
    calls,
    hass: () => ({
      ...fakeHass(states),
      callService: async (...call) => {
        calls.push(call);
      },
    }),
  };
};

/** The switch asks only the lamps that answer. */
export const OneOffline = (() => {
  const { calls, hass } = listening({
    ...ROOM,
    "light.desk": lamp("Desk", "unavailable"),
  });
  return opened(hass, "light.living_room", async () => {
    calls.length = 0;
    await says("2 of 3 lamps on");
    inside("[role=switch]")[0].click();
    expect(calls).toEqual([
      ["light", "turn_off", { entity_id: ["light.floor", "light.strip"] }],
    ]);
  });
})();

/** All lamps of a group: one command for the group. */
export const SwitchesTheGroup = (() => {
  const { calls, hass } = listening(ROOM);
  return opened(hass, "light.living_room", async () => {
    calls.length = 0;
    await says("Different colors");
    inside("[role=switch]")[0].click();
    expect(calls).toEqual([
      ["light", "turn_off", { entity_id: "light.living_room" }],
    ]);
  });
})();

/** The switch of one lamp has nothing to do with the next one that is chosen. */
export const SwitchesOneLamp = (() => {
  const { hass } = listening(ROOM);
  return opened(hass, "light.living_room", async () => {
    await says("Different colors");
    choose("Floor lamp");
    await says("2700 K");
    inside("[role=switch]")[0].click();
    choose("Desk");
    await says("Touch the wheel to turn it on.");
    const [control] = inside("[role=switch]");
    expect(control.ariaChecked).toBe("false");
    expect(control.ariaBusy).toBeNull();
  });
})();

/** The arrow keys change one color of a room, and leave a lamp that is off alone. */
export const KeysInARoom = (() => {
  const { calls, hass } = listening(ROOM);
  return opened(hass, "light.living_room", async () => {
    calls.length = 0;
    await says("Different colors");
    keys("ArrowRight");
    expect(calls).toEqual([
      [
        "light",
        "turn_on",
        { entity_id: "light.floor", color_temp_kelvin: 2800 },
      ],
    ]);
  });
})();

/** Pull a lamp from the white middle to the ring. */
export const PullsToAColor = one(
  lamp("Reading lamp", "on", white(3000)),
  async () => {
    await says("3000 K");
    const disc = wheel();
    const box = disc.getBoundingClientRect();
    const touch = (type, x) =>
      disc.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: "touch",
          isPrimary: true,
          clientX: box.left + box.width * x,
          clientY: box.top + box.height / 2,
        }),
      );
    touch("pointerdown", 0.42);
    touch("pointermove", 0.7);
    touch("pointermove", 0.96);
    touch("pointerup", 0.96);
    await says("Green");
  },
);

/** A forgotten color comes back with Undo. */
export const UndoesForgetting = one(
  lamp("Reading lamp", "on", white(3000)),
  async () => {
    await says("Saved colors");
    named("Blue").dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, button: 0 }),
    );
    await waitFor(() => expect(named("Blue")).toBeUndefined(), {
      timeout: 3000,
    });
    await press(document.body, "Undo");
    await waitFor(() => expect(named("Blue")).toBeTruthy());
  },
);

/** A lamp that is only on or off: its switch, and nothing to slide. */
export const OnlyASwitch = one(
  lamp("Shed", "on", { supported_color_modes: ["onoff"] }),
  async () => {
    await says("Shed", "On");
    expect(inside("[role=slider]")).toEqual([]);
    expect(inside("[role=switch]")).toHaveLength(1);
  },
);

/** On, in a white that has no place on the wheel: it isn't called off. */
export const OwnWhite = one(
  lamp("Strip", "on", {
    supported_color_modes: ["rgbw", "white"],
    color_mode: "white",
    brightness: 204,
  }),
  async () => {
    await says("On, 80%");
    expect(text()).not.toContain("Off.");
    expect(wheel().ariaLabel).toBe(
      "Color of Strip: On. The arrow keys change it.",
    );
  },
);
