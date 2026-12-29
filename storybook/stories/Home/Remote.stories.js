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

const withPlayer = (card, state) => {
  card.hass = {
    ...card.hass,
    states: {
      ...card.hass.states,
      "media_player.apple_tv": {
        ...card.hass.states["media_player.apple_tv"],
        state,
      },
    },
  };
};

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
  // At the edge a tap goes that way.
  await swipe(pad(canvasElement), [0.96, 0.5], [0.96, 0.5]);
  await waitFor(() => expect(commands()).toEqual(["select", "right"]));
});

/** A swipe goes step by step, and that side of the pad lights up. */
export const SwipesThePad = asks(one(APPLE_TV), async ({ canvasElement }) => {
  await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
  const [edge] = deepAll(canvasElement, ".tp-edge.down");
  let lit = 0;
  const watcher = new MutationObserver(() => {
    lit += 1;
  });
  watcher.observe(edge, { attributes: true });
  await swipe(pad(canvasElement), [0.5, 0.2], [0.5, 0.8]);
  await waitFor(() => expect(lit).toBeGreaterThan(0));
  watcher.disconnect();
  expect(new Set(commands())).toEqual(new Set(["down"]));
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

/** Turned on: the focus goes on to the pad, unless it's somewhere else by then. */
export const FocusAfterTurnOn = asks(
  one(APPLE_TV),
  async ({ canvasElement }) => {
    const card = canvasElement.querySelector("fibbers-remote");
    const turnOn = async () => {
      withPlayer(card, "off");
      await waitFor(() => expect(pad(canvasElement)).toBeUndefined());
      const wake = deepAll(canvasElement, "button").find((b) =>
        deepText(b).includes("Turn on"),
      );
      wake.focus();
      wake.click();
    };
    await turnOn();
    withPlayer(card, "idle");
    await waitFor(() =>
      expect(card.shadowRoot.activeElement).toBe(pad(canvasElement)),
    );

    await turnOn();
    const elsewhere = document.createElement("input");
    elsewhere.setAttribute("aria-label", "Elsewhere");
    canvasElement.append(elsewhere);
    elsewhere.focus();
    withPlayer(card, "idle");
    await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  },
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
    // On a lighter surface than the window.
    const [last] = deepAll(document.body, "fibbers-buttons .bg-card, .bg-card")
      .filter((el) => deepText(el).includes("Everything off"))
      .slice(-1);
    expect(getComputedStyle(last).backgroundColor).not.toBe(
      getComputedStyle(deepAll(document.body, "[role=dialog]")[0])
        .backgroundColor,
    );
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

const wait = (ms) =>
  new Promise((done) => {
    setTimeout(done, ms);
  });

const TYPING = one({ ...APPLE_TV, typing: true });
const field = () => deepAll(document.body, "input")[0];

/** `typing`: a text for the field that is open on the Apple TV. It's gone once it's sent. */
export const Keyboard = asks(
  TYPING,
  async (ctx) => {
    await opensKeyboard(ctx);
    await waitFor(() => expect(field()).toBeTruthy());
    field().value = "lighthouse";
    await press(document.querySelector("fibbers-window"), "Send");
    await waitFor(() => expect(windowText()).toContain("Sent"));
    expect(calls).toEqual([
      [
        "apple_tv.set_keyboard_text",
        { config_entry_id: "entry", text: "lighthouse" },
      ],
    ]);
    expect(field().value).toBe("");
  },
  { patch: focused, more: registry },
);

/** The field closes while somebody types: the text stays, and waits. */
export const KeyboardFieldCloses = asks(
  TYPING,
  async (ctx) => {
    await opensKeyboard(ctx);
    await waitFor(() => expect(field()).toBeTruthy());
    field().value = "light";
    const card = ctx.canvasElement.querySelector("fibbers-remote");
    const change = (state) => {
      card.hass = {
        ...card.hass,
        states: {
          ...card.hass.states,
          "binary_sensor.apple_tv_keyboard": { state, attributes: {} },
        },
      };
    };
    change("off");
    await waitFor(() =>
      expect(windowText()).toContain("No text field is open"),
    );
    expect(field().closest("[inert]")).toBeTruthy();
    change("on");
    await waitFor(() => expect(field().closest("[inert]")).toBeNull());
    expect(field().value).toBe("light");
  },
  { patch: focused, more: registry },
);

/** It couldn't be sent: the text is still there. */
export const KeyboardFails = asks(
  TYPING,
  async (ctx) => {
    await opensKeyboard(ctx);
    await waitFor(() => expect(field()).toBeTruthy());
    field().value = "light";
    await press(document.querySelector("fibbers-window"), "Send");
    await waitFor(() =>
      expect(windowText()).toContain("Couldn't send the text"),
    );
    expect(field().value).toBe("light");
  },
  {
    patch: focused,
    more: {
      callWS: async () => {
        throw new Error("no");
      },
    },
  },
);

/** Typing goes on while a text is on its way: it's sent as it was, once, and the rest stays. */
export const KeyboardTypesOn = asks(
  TYPING,
  async (ctx) => {
    await opensKeyboard(ctx);
    await waitFor(() => expect(field()).toBeTruthy());
    field().value = "light";
    await press(document.querySelector("fibbers-window"), "Send");
    field().value = "lighthouse";
    field().dispatchEvent(new Event("input"));
    field().form.requestSubmit();
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0][1].text).toBe("light");
    await wait(300);
    expect(calls).toHaveLength(1);
    expect(field().value).toBe("lighthouse");
  },
  {
    patch: focused,
    more: {
      callWS: () =>
        new Promise((done) => {
          setTimeout(() => done({ config_entry_id: "entry" }), 150);
        }),
    },
  },
);

/** Without the sensor of the Apple TV there is no keyboard. */
export const NoSensor = asks(
  TYPING,
  async ({ canvasElement }) => {
    await waitFor(() => expect(button(canvasElement, "Back")).toBeTruthy());
    expect(button(canvasElement, "Keyboard")).toBeUndefined();
  },
  { more: { entities: { "remote.apple_tv": { platform: "apple_tv" } } } },
);

/** Without `typing` there is no keyboard. */
export const NoKeyboard = asks(one(APPLE_TV), async ({ canvasElement }) => {
  await waitFor(() => expect(button(canvasElement, "Back")).toBeTruthy());
  expect(button(canvasElement, "Keyboard")).toBeUndefined();
});

/** No level: the volume keys of the remote. */
export const VolumeKeys = asks(one(APPLE_TV), async ({ canvasElement }) => {
  await waitFor(() => expect(button(canvasElement, "Louder")).toBeTruthy());
  button(canvasElement, "Louder").click();
  button(canvasElement, "Quieter").click();
  expect(commands()).toEqual(["volume_up", "volume_down"]);
});

const pointer = (el, type, more = {}) =>
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: type !== "pointerleave",
      composed: true,
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      ...more,
    }),
  );

/** Held, a button goes on until it's let go. The click after it isn't one more. */
export const Held = asks(one(TELEVISION), async ({ canvasElement }) => {
  await waitFor(() => expect(button(canvasElement, "Channel up")).toBeTruthy());
  const up = button(canvasElement, "Channel up");
  pointer(up, "pointerdown");
  await waitFor(() => expect(commands().length).toBeGreaterThanOrEqual(3), {
    timeout: 3000,
  });
  // The mouse moves over the icon: still the same button.
  pointer(up.querySelector("svg"), "pointerout");
  const before = commands().length;
  await waitFor(() => expect(commands().length).toBeGreaterThan(before), {
    timeout: 1000,
  });
  // What a browser sends when a finger lets go.
  const click = () =>
    up.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
  pointer(up, "pointerup");
  pointer(up, "pointerleave");
  click();
  const sent = commands().length;
  await wait(500);
  expect(commands()).toHaveLength(sent);
  // The keyboard, and then a new tap.
  up.click();
  expect(commands()).toHaveLength(sent + 1);
  pointer(up, "pointerdown");
  pointer(up, "pointerup");
  click();
  expect(commands()).toHaveLength(sent + 2);
});

/** Another device while louder is held: it stops, and the other one stays as loud as it is. */
export const SwitchesWhileHeld = asks(
  {
    ...REMOTE,
    devices: [
      { ...APPLE_TV, volume_entity: "media_player.television" },
      TELEVISION,
    ],
  },
  async ({ canvasElement }) => {
    await waitFor(() => expect(button(canvasElement, "Louder")).toBeTruthy());
    pointer(button(canvasElement, "Louder"), "pointerdown");
    await wait(600);
    button(canvasElement, "Television").click();
    const sent = calls.length;
    expect(sent).toBeGreaterThan(0);
    await wait(800);
    expect(calls).toHaveLength(sent);
  },
);

/** The pad goes under a finger: nothing goes on, and it works again when it's back. */
export const PadGoesAway = asks(one(APPLE_TV), async ({ canvasElement }) => {
  const card = canvasElement.querySelector("fibbers-remote");
  await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
  const { left, top, width, height } =
    pad(canvasElement).getBoundingClientRect();
  pointer(pad(canvasElement), "pointerdown", {
    clientX: left + width / 2,
    clientY: top + height * 0.04,
  });
  await wait(900);
  withPlayer(card, "off");
  await waitFor(() => expect(pad(canvasElement)).toBeUndefined());
  const sent = calls.length;
  await wait(900);
  expect(calls).toHaveLength(sent);
  withPlayer(card, "idle");
  await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
  await swipe(pad(canvasElement), [0.5, 0.5], [0.5, 0.5]);
  await waitFor(() => expect(commands().at(-1)).toBe("select"));
});

/** Only the player has no state: the remote still works. */
export const PlayerUnknown = asks(
  one(TELEVISION),
  async (ctx) => {
    await fits("Television is on", "OK")(ctx);
    button(ctx.canvasElement, "OK").click();
    expect(commands()).toEqual(["Confirm"]);
  },
  { patch: { "media_player.television": gone } },
);

const seeking = player(
  "media_player.apple_tv",
  {
    media_position: 600,
    media_duration: 3600,
    supported_features: 1 + 2 + 16384,
  },
  "playing",
);

/** Seeking: where it goes, and how far that is. */
export const Seeks = asks(
  one(APPLE_TV),
  async ({ canvasElement }) => {
    await waitFor(() => expect(pad(canvasElement)).toBeTruthy());
    const surface = pad(canvasElement);
    const box = surface.getBoundingClientRect();
    const at = (x) => ({
      clientX: box.left + box.width * x,
      clientY: box.top + box.height / 2,
    });
    pointer(surface, "pointerdown", at(0.3));
    for (const x of [0.35, 0.4, 0.5, 0.6, 0.7]) {
      pointer(surface, "pointermove", at(x));

      await wait(40);
    }
    await waitFor(() =>
      expect(deepText(surface).replace(/\s+/g, " ").trim()).toMatch(
        /^\d+:\d\d Ahead \d+:\d\d/,
      ),
    );
    pointer(surface, "pointerup", at(0.7));
    await waitFor(() =>
      expect(calls.map(([service]) => service)).toContain(
        "media_player.media_seek",
      ),
    );
  },
  { patch: seeking },
);

/** `power_on`: a television that follows its Apple TV. */
export const PowerOn = asks(
  one({ ...TELEVISION, power_on: "media_player.living_room" }),
  async ({ canvasElement }) => {
    await press(canvasElement, "Turn on");
    await waitFor(() =>
      expect(calls).toEqual([
        ["media_player.turn_on", { entity_id: "media_player.living_room" }],
      ]),
    );
  },
  { patch: { "media_player.television": off } },
);

/** What was chosen is there again next time. */
export const Remembers = {
  ...asks({ ...REMOTE, remember: true }, async ({ canvasElement }) => {
    await press(canvasElement, "Television");
    const again = document.createElement("fibbers-remote");
    again.setConfig({ ...REMOTE, remember: true });
    again.hass = canvasElement.querySelector("fibbers-remote").hass;
    canvasElement.append(again);
    await waitFor(() => expect(button(again, "OK")).toBeTruthy());
    again.remove();
  }),
  beforeEach: () => () => localStorage.clear(),
};

/** An Android TV: a menu key, and previous and next of its remote among the shortcuts. */
export const AndroidTV = asks(
  {
    type: "custom:fibbers-remote",
    device: "androidtv",
    entity: "remote.television",
    name: "Set",
    shortcuts: [{ name: "Film light", entity: "scene.films" }],
  },
  async (ctx) => {
    await fits("Set is on", "Menu", "Channel")(ctx);
    button(ctx.canvasElement, "Shortcuts").click();
    await press(document.querySelector("fibbers-window"), "Next");
    expect(commands()).toEqual(["MEDIA_NEXT"]);
  },
);

/** An id that doesn't exist, with the option it came from. The rest works. */
export const WrongId = asks(
  one({ ...TELEVISION, volume_entity: "media_player.televisoin" }),
  fits("media_player.televisoin doesn't exist (option volume_entity)", "OK"),
);

/** A long title: two lines at most. */
export const LongTitle = asks(
  one(TELEVISION),
  async (ctx) => {
    await fits("The lighthouse keeper")(ctx);
    const [title] = deepAll(ctx.canvasElement, "[role=status]");
    expect(title.getBoundingClientRect().height).toBeLessThanOrEqual(48);
  },
  {
    width: 304,
    patch: player("media_player.television", {
      media_title:
        "The lighthouse keeper who counted every wave between the harbour and the far islands, part twelve",
    }),
  },
);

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

/** A refusal is said, also when it comes after another device was chosen. */
export const Refused = asks(
  { ...REMOTE, devices: [TELEVISION, APPLE_TV] },
  async ({ canvasElement }) => {
    await waitFor(() => expect(button(canvasElement, "OK")).toBeTruthy());
    button(canvasElement, "OK").click();
    button(canvasElement, "Apple TV").click();
    await waitFor(() =>
      expect(deepText(document.body)).toContain("Television didn't answer"),
    );
  },
  {
    more: {
      callService: async () => {
        await new Promise((done) => {
          setTimeout(done, 100);
        });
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
