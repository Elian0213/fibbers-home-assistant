import { expect, waitFor } from "storybook/test";

import { ALERT, alertHass } from "../src/home/alert.js";
import { closeDialog, deepAll, deepText, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Windows/Needs you",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The window of `kind: needs_you`: per thing what it is, a line of help and what can be done. Invented household.",
      },
    },
  },
  // The window stays open for the accessibility test; the next story starts without.
  beforeEach: () => closeDialog,
};

const FINE = {
  "sensor.dimmer_switch_battery": { state: "64" },
  "light.bedroom": { state: "off" },
  "update.home_assistant_core": { state: "off" },
  "update.radio_one": { state: "off" },
  "update.hall_sensor": { state: "off" },
};
const only = (id, st) => ({ ...FINE, [id]: st });

const dialogText = () =>
  deepAll(document.body, "[role=dialog]")
    .map(deepText)
    .join(" ")
    .replace(/\s+/g, " ");
const buttons = () =>
  deepAll(document.body, "fibbers-needs-you")
    .flatMap((body) => deepAll(body.shadowRoot, "button"))
    .map((el) => deepText(el).trim());
const says = (...texts) =>
  waitFor(() => {
    const text = dialogText();
    texts.forEach((part) => expect(text).toContain(part));
  });

/** Open the window from the card and look. */
const opened = (hass, look, config = ALERT) =>
  story(config, {
    hass,
    width: 390,
    play: async (ctx) => {
      await press(ctx.canvasElement, "need");
      await look(ctx);
    },
  });

/** Press a button of the window and catch the page it goes to, without leaving the story. */
async function goesTo(label) {
  const went = [];
  const { pushState, replaceState } = window.history;
  const caught = (real) =>
    function state(data, unused, url) {
      if (String(url).startsWith("/config")) went.push(url);
      else real.call(window.history, data, unused, url);
    };
  window.history.pushState = caught(pushState);
  window.history.replaceState = caught(replaceState);
  try {
    await press(document.body, label);
    await waitFor(() => expect(went).toHaveLength(1));
  } finally {
    window.history.pushState = pushState;
    window.history.replaceState = replaceState;
  }
  return went[0];
}

/** A battery, a lamp and three updates. */
export const Filled = opened(alertHass(), async () => {
  await says(
    "3 things need you",
    "Dimmer switch, 1% left",
    "It needs a new battery.",
    "Bedroom lamp is offline",
    "Is it switched off at the wall?",
    "3 updates are ready",
    "Home Assistant and 2 more. Make a backup first.",
  );
  expect(buttons()).toEqual([
    "Open the device",
    "Try again",
    "Open the device",
    "See updates",
  ]);
});

/** A lamp that doesn't answer opens the page of its device, with the line of help above it. */
export const LampOpensItsDevice = opened(
  {
    ...alertHass(only("light.bedroom", { state: "unavailable" })),
    entities: { "light.bedroom": { device_id: "bedroom_lamp" } },
  },
  async () => {
    await says("Bedroom lamp is offline", "Is it switched off at the wall?");
    expect(buttons()).toEqual(["Try again", "Open the device"]);
    expect(await goesTo("Open the device")).toBe(
      "/config/devices/device/bedroom_lamp",
    );
  },
);

/** A lamp without a device opens the lamp itself, as a battery does. */
export const LampWithoutDevice = opened(
  alertHass(only("light.bedroom", { state: "unavailable" })),
  async () => {
    await says("Bedroom lamp is offline");
    const asked = [];
    const hear = (e) => {
      e.stopImmediatePropagation();
      asked.push(e.detail.entityId);
    };
    window.addEventListener("hass-more-info", hear, true);
    await press(document.body, "Open the device");
    window.removeEventListener("hass-more-info", hear, true);
    expect(asked).toEqual(["light.bedroom"]);
  },
);

/** The battery opens the page of its device in Home Assistant. */
export const OpensTheDevice = opened(alertHass(), async () => {
  await says("Dimmer switch, 1% left");
  expect(await goesTo("Open the device")).toBe(
    "/config/devices/device/dimmer_switch",
  );
});

/** The updates open the updates of Home Assistant. */
export const SeesUpdates = opened(alertHass(), async () => {
  await says("3 updates are ready");
  expect(await goesTo("See updates")).toBe("/config/updates");
});

/** One update: its name, without "and more". */
export const OneUpdate = opened(
  alertHass(only("update.home_assistant_core", { state: "on" })),
  () =>
    says(
      "1 thing needs you",
      "1 update is ready",
      "Home Assistant. Make a backup first.",
    ),
);

/** A battery of a sensor without a device has the name of the sensor. */
export const BatteryWithoutDevice = opened(
  alertHass({
    ...FINE,
    "sensor.hall_sensor_battery": {
      state: "12",
      attributes: { friendly_name: "Hall sensor", device_class: "battery" },
    },
  }),
  () => says("Hall sensor, 12% left", "Open the device"),
);

/** Everything was solved while the window was open. */
export const NothingLeft = opened(
  alertHass(only("sensor.dimmer_switch_battery", { state: "1" })),
  async ({ canvasElement }) => {
    await says("Dimmer switch, 1% left");
    const { hass } = canvasElement.querySelector("fibbers-list");
    canvasElement.querySelector("fibbers-list").hass = {
      ...hass,
      states: {
        ...hass.states,
        "sensor.dimmer_switch_battery": {
          ...hass.states["sensor.dimmer_switch_battery"],
          state: "64",
        },
      },
    };
    await says("All clear");
    expect(buttons()).toEqual([]);
  },
);

/** Try again asks Home Assistant to look at the lamp. */
export const TriesAgain = (() => {
  const calls = [];
  const hass = alertHass(only("light.bedroom", { state: "unavailable" }));
  return opened(
    { ...hass, callService: (...call) => calls.push(call) },
    async () => {
      await press(document.body, "Try again");
      expect(calls).toEqual([
        ["homeassistant", "update_entity", { entity_id: "light.bedroom" }],
      ]);
    },
  );
})();

const BACKUP = { type: "backup_age", entity: "sensor.last_backup" };

/** With a check on the backup: when the last one was. */
export const LastBackup = opened(
  alertHass({
    "sensor.last_backup": {
      state: new Date(Date.now() - 5 * 3.6e6).toISOString(),
    },
  }),
  () => says("3 things need you", "The last backup was 5 hr ago"),
  {
    ...ALERT,
    rows: [{ ...ALERT.rows[0], checks: [...ALERT.rows[0].checks, BACKUP] }],
  },
);
