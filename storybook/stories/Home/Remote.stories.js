import { expect, waitFor } from "storybook/test";

import { makeHass } from "../../src/hass.js";
import {
  APPLE_TV,
  REMOTE,
  TELEVISION,
  TV_ON,
  tvHass,
} from "../../src/home/tv.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Home/Remote",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The remote of a television or an Apple TV: a touch pad or arrows, the volume and the apps. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const one = (device, more = {}) => ({
  type: "custom:fibbers-remote",
  ...device,
  ...more,
});
const gone = { state: "unavailable", attributes: {} };
const off = { state: "off", attributes: {} };
const player = (id, attributes, state = TV_ON[id].state) => ({
  [id]: { state, attributes: { ...TV_ON[id].attributes, ...attributes } },
});
const film = player("media_player.apple_tv", {
  media_title: "Films",
  media_position: 1020,
  media_duration: 3600,
});

const calls = [];
/** A Home Assistant that writes down what it's asked, and does nothing. */
const listening = (patch = {}, more = {}) => ({
  ...tvHass(patch),
  callService: async (domain, service, data, target) => {
    calls.push([`${domain}.${service}`, { ...data, ...target }]);
  },
  ...more,
});
const asks = (config, look, { patch, more, width = 374 } = {}) =>
  story(config, {
    hass: listening(patch, more),
    width,
    play: async (ctx) => {
      calls.length = 0;
      await look(ctx);
    },
  });
const button = (el, name) =>
  deepAll(el, "button").find(
    (b) => (b.ariaLabel ?? deepText(b).replace(/\s+/g, " ").trim()) === name,
  );
const commands = () =>
  calls
    .filter(([service]) => service === "remote.send_command")
    .map(([, { command }]) => command);
const pad = (el) => deepAll(el, "[role=application]")[0];
const windowText = () =>
  deepAll(document.body, "[role=dialog]")
    .map(deepText)
    .join(" ")
    .replace(/\s+/g, " ");

/** An Apple TV: the touch pad, the sound of the television and the apps. */
export const AppleTV = asks(
  REMOTE,
  async (ctx) => {
    await fits(
      "Apple TV",
      "Television",
      "Films",
      "Paused, 43 minutes left",
      "Swipe to move, tap to choose",
      "47%",
      "All 6",
    )(ctx);
    const root = ctx.canvasElement;
    button(root, "Back").click();
    button(root, "Home").click();
    expect(commands()).toEqual(["menu", "home"]);
    button(root, "Louder").click();
    expect(calls.at(-1)).toEqual([
      "media_player.volume_set",
      { entity_id: "media_player.television", volume_level: 0.52 },
    ]);
  },
  { patch: film },
);

/** The other device: arrows around OK, and the channels. */
export const Television = asks(REMOTE, async (ctx) => {
  const root = ctx.canvasElement;
  await press(root, "Television");
  await fits("Channel 1", "Television is on", "OK", "Channel")(ctx);
  ["Up", "Right", "Down", "Left", "OK", "Channel up"].forEach((name) =>
    button(root, name).click(),
  );
  expect(commands()).toEqual([
    "CursorUp",
    "CursorRight",
    "CursorDown",
    "CursorLeft",
    "Confirm",
    "ChannelStepUp",
  ]);
});

/** A finger over the pad, in parts of its width and height. */
const swipe = (el, from, to) => {
  const box = el.getBoundingClientRect();
  const at = (type, [x, y]) =>
    el.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
        button: 0,
        clientX: box.left + box.width * x,
        clientY: box.top + box.height * y,
      }),
    );
  at("pointerdown", from);
  const pause = () =>
    new Promise((done) => {
      setTimeout(done, 30);
    });
  const steps = to === from ? 0 : 8;
  return Array.from({ length: steps }, (_, i) => (i + 1) / steps)
    .reduce(
      (before, part) =>
        before.then(() => {
          at(
            "pointermove",
            from.map((v, i) => v + (to[i] - v) * part),
          );
          return pause();
        }),
      pause(),
    )
    .then(() => at("pointerup", to));
};

/** A tap in the middle of the pad chooses. */
export const TapsThePad = asks(one(APPLE_TV), async ({ canvasElement }) => {
  await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
  await swipe(pad(canvasElement), [0.5, 0.5], [0.5, 0.5]);
  await waitFor(() => expect(commands()).toEqual(["select"]));
});

/** The keys do what the pad does. */
export const Keys = asks(one(APPLE_TV), async ({ canvasElement }) => {
  await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
  ["ArrowUp", "ArrowLeft", "Enter", "Escape"].forEach((key) =>
    pad(canvasElement).dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, composed: true }),
    ),
  );
  expect(commands()).toEqual(["up", "left", "select", "menu"]);
});

/** Off: one thing to do. The rest waits. */
export const Off = asks(
  one(APPLE_TV),
  async (ctx) => {
    await fits("Apple TV is off", "Turn it on to use the remote")(ctx);
    const root = ctx.canvasElement;
    expect(pad(root)).toBeUndefined();
    expect(button(root, "Back").closest("[inert]")).toBeTruthy();
    await press(root, "Turn on");
    await waitFor(() =>
      expect(calls).toEqual([
        ["media_player.turn_on", { entity_id: "media_player.apple_tv" }],
      ]),
    );
  },
  { patch: { "media_player.apple_tv": off } },
);

export const TurnsOff = asks(one(TELEVISION), async ({ canvasElement }) => {
  await waitFor(() => expect(button(canvasElement, "Turn off")).toBeTruthy());
  button(canvasElement, "Turn off").click();
  await waitFor(() =>
    expect(calls).toEqual([
      ["media_player.turn_off", { entity_id: "media_player.television" }],
    ]),
  );
});

export const Offline = asks(
  one(TELEVISION),
  async (ctx) => {
    await fits("Television", "Offline")(ctx);
    expect(button(ctx.canvasElement, "Turn on").disabled).toBe(true);
  },
  {
    patch: {
      "remote.television": gone,
      "media_player.television": gone,
    },
  },
);

/** The favourites first, and every app in a window. */
export const Apps = asks(
  one({ ...APPLE_TV, favourites: ["Series", "News"] }),
  async ({ canvasElement }) => {
    await press(canvasElement, "News");
    expect(calls).toEqual([
      [
        "media_player.select_source",
        { entity_id: "media_player.apple_tv", source: "News" },
      ],
    ]);
    await press(canvasElement, "All 6");
    await waitFor(() => {
      expect(windowText()).toContain("Apps on Apple TV");
      expect(windowText()).toContain("Sport");
    });
  },
);

const SHORTCUTS = [
  {
    name: "Film light",
    icon: "solar:clapperboard-play-bold-duotone",
    entity: "scene.films",
  },
  {
    name: "Everything off",
    confirm: true,
    targets: { media_off: ["media_player.television"] },
  },
];

/** `shortcuts`: a button that opens them, with previous and next. */
export const Shortcuts = asks(
  one(APPLE_TV, { shortcuts: SHORTCUTS }),
  async ({ canvasElement }) => {
    await waitFor(() =>
      expect(button(canvasElement, "Shortcuts")).toBeTruthy(),
    );
    button(canvasElement, "Shortcuts").click();
    await waitFor(() => {
      const text = windowText();
      ["Film light", "Everything off", "What is playing", "Next"].forEach(
        (part) => expect(text).toContain(part),
      );
    });
    await press(document.querySelector("fibbers-window"), "Next");
    expect(calls).toEqual([
      ["media_player.media_next_track", { entity_id: "media_player.apple_tv" }],
    ]);
  },
);

const focused = {
  "binary_sensor.apple_tv_keyboard": { state: "on", attributes: {} },
};
const registry = {
  callWS: async () => ({ config_entry_id: "entry" }),
};
const opensKeyboard = async ({ canvasElement }) => {
  await waitFor(() => expect(button(canvasElement, "Keyboard")).toBeTruthy());
  button(canvasElement, "Keyboard").click();
};

/** The keyboard: a text for the field that is open on the Apple TV. It's gone once it's sent. */
export const Keyboard = asks(
  one(APPLE_TV),
  async (ctx) => {
    await opensKeyboard(ctx);
    const field = () => deepAll(document.body, "[role=dialog] input")[0];
    await waitFor(() =>
      expect(deepAll(document.body, "input")[0]).toBeTruthy(),
    );
    const input = field() ?? deepAll(document.body, "input")[0];
    input.value = "lighthouse";
    await press(document.querySelector("fibbers-window"), "Send");
    await waitFor(() => expect(windowText()).toContain("Sent"));
    expect(calls).toEqual([
      [
        "apple_tv.set_keyboard_text",
        { config_entry_id: "entry", text: "lighthouse" },
      ],
    ]);
    expect(input.value).toBe("");
  },
  { patch: focused, more: registry },
);

/** No field is open on the Apple TV: nothing to type in. */
export const KeyboardWithoutAField = asks(one(APPLE_TV), async (ctx) => {
  await opensKeyboard(ctx);
  await waitFor(() => expect(windowText()).toContain("No text field is open"));
  expect(deepAll(document.body, "input")).toEqual([]);
});

/** A television has no keyboard, and neither has an Apple TV without the sensor. */
export const NoKeyboard = asks(
  one(APPLE_TV),
  async ({ canvasElement }) => {
    await waitFor(() => expect(button(canvasElement, "Back")).toBeTruthy());
    expect(button(canvasElement, "Keyboard")).toBeUndefined();
  },
  { more: { entities: { "remote.apple_tv": { platform: "apple_tv" } } } },
);

/** No level: the volume keys of the remote. */
export const VolumeKeys = asks(one(APPLE_TV), async ({ canvasElement }) => {
  await waitFor(() => expect(button(canvasElement, "Louder")).toBeTruthy());
  button(canvasElement, "Louder").click();
  button(canvasElement, "Quieter").click();
  expect(commands()).toEqual(["volume_up", "volume_down"]);
});

/** Held, a button goes on until it's let go. */
export const Held = asks(one(TELEVISION), async ({ canvasElement }) => {
  await waitFor(() => expect(button(canvasElement, "Channel up")).toBeTruthy());
  const up = button(canvasElement, "Channel up");
  up.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  await waitFor(() => expect(commands().length).toBeGreaterThanOrEqual(3), {
    timeout: 3000,
  });
  up.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  const sent = commands().length;
  await new Promise((done) => {
    setTimeout(done, 500);
  });
  expect(commands()).toHaveLength(sent);
});

/** `auto_select: playing`: opens at the one that plays. */
export const OpensAtWhatPlays = asks(
  {
    ...REMOTE,
    devices: [TELEVISION, APPLE_TV],
    auto_select: "playing",
  },
  shows("Swipe to move, tap to choose"),
  { patch: player("media_player.apple_tv", {}, "playing") },
);

/** A device nobody knows: its own commands. */
export const Generic = asks(
  {
    type: "custom:fibbers-remote",
    device: "generic",
    entity: "remote.television",
    name: "Projector",
    commands: { up: "KEY_UP", ok: "KEY_OK", volume_up: "KEY_LOUD" },
  },
  async (ctx) => {
    await fits("Projector", "OK")(ctx);
    expect(button(ctx.canvasElement, "Down")).toBeUndefined();
    button(ctx.canvasElement, "Up").click();
    expect(commands()).toEqual(["KEY_UP"]);
  },
);

/** A refusal is said: a remote that does nothing looks like one that works. */
export const Refused = asks(
  one(TELEVISION),
  async ({ canvasElement }) => {
    await waitFor(() => expect(button(canvasElement, "OK")).toBeTruthy());
    button(canvasElement, "OK").click();
    await waitFor(() =>
      expect(deepText(document.body)).toContain("Television didn't answer"),
    );
  },
  {
    more: {
      callService: async () => {
        throw new Error("no");
      },
    },
  },
);

/** With the bridge the pad streams a real touch to the Apple TV. */
export const NativeTouch = (() => {
  const sent = [];
  const base = makeHass({ bridge: true });
  return story(
    one({ ...APPLE_TV, media_player: "media_player.apple_tv_no_timeline" }),
    {
      hass: {
        ...base,
        connection: {
          ...base.connection,
          sendMessagePromise: async (msg) => {
            sent.push(msg.mode);
          },
        },
      },
      width: 374,
      play: async ({ canvasElement }) => {
        sent.length = 0;
        await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
        await swipe(pad(canvasElement), [0.3, 0.5], [0.8, 0.5]);
        await waitFor(() => {
          expect(sent[0]).toBe("press");
          expect(sent.at(-1)).toBe("release");
        });
      },
    },
  );
})();

export const Narrow = asks(REMOTE, fits("Apple TV", "47%", "Back"), {
  width: 304,
});
