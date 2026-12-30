import { expect, waitFor } from "storybook/test";

import { homeHass } from "../../src/home-pages.js";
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
  title: "Cards/Home/Buttons",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Buttons that choose a mood or a station, start something, or turn it off. Invented household.",
      },
    },
  },
};

const MOODS = [
  ["Bright", "sun"],
  ["Romantic", "heart"],
  ["Cozy fire", "fire"],
  ["Films", "clapperboard-play"],
  ["Ocean", "waterdrops"],
  ["Sunset", "sunset"],
  ["Relax", "moon-stars"],
  ["Read", "notebook"],
  ["Focus", "lightbulb"],
  ["Night light", "moon"],
  ["Party", "confetti"],
].map(([name, icon]) => ({
  name,
  icon: `solar:${icon}-bold-duotone`,
  entity: `scene.${name.toLowerCase().replace(" ", "_")}`,
}));

const moods = (count, more = {}) => ({
  type: "custom:fibbers-buttons",
  buttons: MOODS.slice(0, count),
  ...more,
});
const at = (width, config, play) =>
  story(config, { hass: lightsHass(), width, play });

const options = (root) => deepAll(root, "button[aria-pressed]");
const marked = (root) =>
  options(root)
    .filter((el) => el.ariaPressed === "true")
    .map((el) => deepText(el).trim());
const inARow = (root) => {
  const tops = options(root).map((el) => el.getBoundingClientRect().top);
  return tops.filter((top) => top === tops[0]).length;
};

/** Moods on a phone: three in a row, the first six, and a button for the rest. The one
 * started last is marked. */
export const Moods = at(374, moods(11, { show: 6 }), async (ctx) => {
  await fits("Bright", "Sunset", "All 11 moods")(ctx);
  const root = ctx.canvasElement;
  expect(options(root)).toHaveLength(6);
  expect(inARow(root)).toBe(3);
  expect(marked(root)).toEqual(["Cozy fire"]);
});

/** On a desktop six in a row. */
export const MoodsWide = at(1030, moods(11, { show: 6 }), async (ctx) => {
  await fits("Bright", "Sunset")(ctx);
  expect(inARow(ctx.canvasElement)).toBe(6);
});

/** All of them, and back. */
export const AllMoods = at(374, moods(11, { show: 6 }), async (ctx) => {
  const root = ctx.canvasElement;
  await press(root, "All 11 moods");
  await waitFor(() => expect(options(root)).toHaveLength(11));
  await press(root, "Less");
  await waitFor(() => expect(options(root)).toHaveLength(6));
});

/** A tap starts it, and marks it. */
export const Starts = at(374, moods(6), async ({ canvasElement }) => {
  await press(canvasElement, "Ocean");
  await waitFor(() => expect(marked(canvasElement)).toEqual(["Ocean"]));
});

/** In half a column: two in a row. */
export const Narrow = at(171, moods(4), async (ctx) => {
  await fits("Romantic", "Cozy fire")(ctx);
  expect(inARow(ctx.canvasElement)).toBe(2);
});

/** Long names on the narrowest phone. */
export const LongNames = at(
  304,
  moods(0, {
    buttons: [
      "Reading in the evening",
      "Breakfast together",
      "Dinner with friends",
    ].map((name, i) => ({ name, entity: `scene.long_${i}` })),
  }),
  fits("Reading in the evening", "Breakfast together"),
);

const RADIO = {
  type: "custom:fibbers-buttons",
  entity: "input_select.radio_station",
};

/** The options of a select, and a button that opens all of them. */
export const Stations = story(
  { ...RADIO, show: 5 },
  {
    hass: homeHass(),
    width: 374,
    play: async (ctx) => {
      await fits("Radio One", "Classic Bay", "All 18")(ctx);
      const root = ctx.canvasElement;
      expect(deepText(root)).not.toContain("Night Waves");
      expect(marked(root)).toEqual(["Radio One"]);
      await press(root, "All 18");
      await waitFor(() =>
        expect(
          deepAll(document.body, "[role=dialog]").map(deepText).join(" "),
        ).toContain("Night Waves"),
      );
      await closeDialog();
      await press(root, "Radio Two");
      await waitFor(() => expect(marked(root)).toEqual(["Radio Two"]));
    },
  },
);

/** A select that has no choice yet: it can still be made. */
export const NoChoiceYet = (() => {
  const hass = homeHass();
  const radio = hass.states[RADIO.entity];
  return story(
    { ...RADIO, show: 5 },
    {
      hass: {
        ...hass,
        states: {
          ...hass.states,
          [RADIO.entity]: { ...radio, state: "unknown" },
        },
      },
      play: async (ctx) => {
        await fits("Radio One", "All 18")(ctx);
        expect(marked(ctx.canvasElement)).toEqual([]);
      },
    },
  );
})();

/** Without `show`, or with room for all: every option. */
export const EveryStation = story(
  { ...RADIO, show: 18 },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await fits("Radio One", "Kids Corner")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("All 18");
    },
  },
);

export const StationsNarrow = story(
  { ...RADIO, show: 5 },
  { hass: homeHass(), width: 171, play: fits("Radio One", "All 18") },
);

export const WrongId = story(
  { ...RADIO, entity: "input_select.radio_stashun" },
  {
    hass: homeHass(),
    play: fits("input_select.radio_stashun doesn't exist (option entity)"),
  },
);

/** Something to switch, something with an action, and when it's on. */
export const Actions = at(
  374,
  moods(0, {
    buttons: [
      { name: "Desk", entity: "light.desk", icon: "solar:lamp-bold-duotone" },
      {
        name: "Kitchen",
        tap_action: { action: "navigate", navigation_path: "/home/kitchen" },
        active_when: { entity: "light.kitchen" },
      },
    ],
  }),
  async ({ canvasElement }) => {
    await waitFor(() => expect(marked(canvasElement)).toEqual(["Kitchen"]));
    await press(canvasElement, "Desk");
    await waitFor(() =>
      expect(marked(canvasElement)).toEqual(["Desk", "Kitchen"]),
    );
  },
);

const OFF = moods(0, {
  buttons: [
    {
      name: "Everything off",
      confirm: true,
      targets: {
        lights: ["light.floor_lamp", "light.tv_strip", "light.bedroom"],
      },
    },
  ],
});

/** Asks first and says what goes off. For a moment that can be undone. */
export const EverythingOff = at(374, OFF, async (ctx) => {
  await fits("Everything off", "2 lamps")(ctx);
  const root = ctx.canvasElement;
  await press(root, "Everything off");
  await shows("Tap again: Everything off")(ctx);
  await press(root, "Tap again");
  await shows("Turned off at", "Undo")(ctx);
  await press(root, "Undo");
  await waitFor(() => expect(deepText(root)).not.toContain("Undo"));
});

export const EverythingIsOff = at(
  374,
  moods(0, {
    buttons: [{ ...OFF.buttons[0], targets: { lights: ["light.hall"] } }],
  }),
  fits("Everything off", "Everything is already off"),
);

/** Without `confirm` one tap is enough, and it can be undone too. */
export const OffAtOnce = at(
  374,
  moods(0, { buttons: [{ ...OFF.buttons[0], confirm: false }] }),
  async (ctx) => {
    await fits("Everything off", "2 lamps")(ctx);
    await press(ctx.canvasElement, "Everything off");
    await shows("Turned off at", "Undo")(ctx);
  },
);

/** Moods stay moods next to a button that turns things off. */
export const MoodsAndOff = at(
  374,
  { ...moods(4, { show: 3 }), buttons: [...MOODS.slice(0, 4), OFF.buttons[0]] },
  async (ctx) => {
    await fits("All 4 moods", "Everything off")(ctx);
    expect(inARow(ctx.canvasElement)).toBe(3);
  },
);

/** The select doesn't answer. */
export const Offline = story(RADIO, {
  hass: homeHass({ "input_select.radio_station": { state: "unavailable" } }),
  play: fits("Radio stations", "Offline"),
});

/** In the editor nothing opens. */
export const InTheEditor = {
  ...story(RADIO, {
    play: async ({ canvasElement }) => {
      await press(canvasElement, "All 18");
      expect(document.querySelector("fibbers-window[open]")).toBeNull();
    },
  }),
  render: () => {
    const card = renderCard({ ...RADIO, show: 5 }, homeHass());
    card.preview = true;
    return card;
  },
};

/** Turned on again a little later: it goes off again. */
export const OffAgain = at(
  374,
  moods(0, { buttons: [{ ...OFF.buttons[0], confirm: false }] }),
  async (ctx) => {
    await shows("2 lamps")(ctx);
    const root = ctx.canvasElement;
    const [card] = deepAll(root, "fibbers-buttons");
    await press(root, "Everything off");
    await shows("Undo")(ctx);
    const { now } = Date;
    try {
      // Somebody turns a lamp on a few seconds later, and it goes off again.
      Date.now = () => now() + 3000;
      await card.hass.callService("light", "turn_on", {
        entity_id: "light.tv_strip",
      });
      const isOn = () => card.hass.states["light.tv_strip"].state;
      await waitFor(() => expect(isOn()).toBe("on"));
      await press(root, "Everything off");
      await waitFor(() => expect(isOn()).toBe("off"));
    } finally {
      Date.now = now;
    }
  },
);

/** Two quick taps: the way back is made once, with everything still on. */
export const TwoQuickTaps = (() => {
  const calls = [];
  const hass = {
    ...lightsHass(),
    callService: async (...call) => calls.push(call),
  };
  return story(moods(0, { buttons: [{ ...OFF.buttons[0], confirm: false }] }), {
    hass,
    width: 374,
    play: async (ctx) => {
      calls.length = 0;
      await shows("2 lamps")(ctx);
      const [button] = deepAll(ctx.canvasElement, "button");
      button.click();
      button.click();
      await shows("Undo")(ctx);
      expect(calls.filter(([domain]) => domain === "scene")).toHaveLength(1);
    },
  });
})();
