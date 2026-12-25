import { expect, waitFor } from "storybook/test";

import { moreHass } from "../src/home/more.js";
import { closeDialog, deepAll, deepText, fits, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Status & Data/Rows",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Rows that open an entity, the automations or a page. Invented household.",
      },
    },
  },
};

const page = (path) => ({
  action: "navigate",
  navigation_path: `/your-dashboard/${path}`,
});

const SETTINGS = {
  type: "custom:fibbers-rows",
  rows: [
    {
      entity: "input_datetime.alarm_time",
      name: "Alarm",
      icon: "solar:alarm-bold-duotone",
      tap_action: page("alarm"),
    },
    {
      entity: "input_boolean.kitchen_motion_light",
      name: "Kitchen light",
      icon: "solar:chef-hat-bold-duotone",
      secondary: "Turns on when you walk in",
      tap_action: page("kitchen"),
    },
  ],
};

const SENSORS = {
  type: "custom:fibbers-rows",
  rows: [
    { entity: "sensor.kitchen_temperature", name: "Inside" },
    {
      entity: "binary_sensor.kitchen_motion",
      name: "Motion",
      related: ["input_boolean.kitchen_motion_light"],
    },
  ],
};

const BEHIND = {
  type: "custom:fibbers-rows",
  rows: [
    {
      domain: "automation",
      name: "Automations",
      icon: "solar:bolt-bold-duotone",
    },
    {
      entity: "sensor.backup_last_successful_automatic_backup",
      name: "Backup",
      icon: "solar:server-bold-duotone",
    },
    {
      name: "System",
      icon: "solar:cpu-bold-duotone",
      secondary: "Memory, storage and network",
      tap_action: page("system"),
    },
  ],
};

const rowsText = (canvasElement) =>
  deepAll(canvasElement, "li").map(deepText).join(" ");

const dialogText = () =>
  deepAll(document.body, "[role=dialog]").map(deepText).join(" ");

/** Settings: the second line is the state, or the text of `secondary`. */
export const Settings = story(SETTINGS, {
  hass: moreHass(),
  width: 390,
  play: fits("Alarm", "07:30", "Kitchen light", "Turns on when you walk in"),
});

/** Sensors: a number is on the right, the room is the second line. */
export const Sensors = story(SENSORS, {
  hass: moreHass(),
  width: 390,
  play: fits("Inside", "20.4°", "Kitchen", "Motion", "Kitchen, Clear"),
});

/** Behind the scenes: the automations with how many, an entity and a link to a page. */
export const BehindTheScenes = story(BEHIND, {
  hass: moreHass(),
  width: 390,
  play: fits(
    "Automations",
    "25",
    "1 is off",
    "Backup",
    "04:50",
    "System",
    "Memory, storage and network",
  ),
});

/** A row asks for the window of its entity, with its own name and what belongs to it. */
export const OpensTheEntity = story(SENSORS, {
  hass: moreHass(),
  width: 390,
  play: async ({ canvasElement }) => {
    const asked = [];
    const hear = (e) => {
      e.stopImmediatePropagation();
      asked.push(e.detail);
    };
    window.addEventListener("hass-more-info", hear, true);
    await press(canvasElement, "Inside");
    await press(canvasElement, "Motion");
    window.removeEventListener("hass-more-info", hear, true);
    expect(asked).toEqual([
      { entityId: "sensor.kitchen_temperature", name: "Inside" },
      {
        entityId: "binary_sensor.kitchen_motion",
        name: "Motion",
        related: ["input_boolean.kitchen_motion_light"],
      },
    ]);
  },
});

/** The row of the automations opens their window. */
export const OpensTheAutomations = story(BEHIND, {
  hass: moreHass(),
  width: 390,
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Automations");
    await waitFor(() => expect(dialogText()).toContain("25 automations"));
    await closeDialog();
  },
});

/** Offline: the word in amber, without the value. */
export const Offline = story(SENSORS, {
  hass: moreHass({
    change: {
      "sensor.kitchen_temperature": {
        entity_id: "sensor.kitchen_temperature",
        state: "unavailable",
        attributes: { device_class: "temperature" },
      },
    },
  }),
  width: 390,
  play: async (ctx) => {
    await fits("Inside", "Offline")(ctx);
    expect(rowsText(ctx.canvasElement)).not.toContain("°");
  },
});

/** An id that doesn't exist says so, with the option it came from. */
export const WrongId = story(
  {
    type: "custom:fibbers-rows",
    rows: [
      { entity: "sensor.kitchen_temprature", name: "Inside" },
      ...SENSORS.rows.slice(1),
    ],
  },
  {
    hass: moreHass(),
    width: 390,
    play: fits(
      "Inside",
      "sensor.kitchen_temprature doesn't exist (option rows)",
      "Motion",
    ),
  },
);

/** No automations: the row says 0, without a second line. */
export const NoAutomations = story(
  { type: "custom:fibbers-rows", rows: [BEHIND.rows[0]] },
  {
    hass: (() => {
      const hass = moreHass();
      Object.keys(hass.states)
        .filter((id) => id.startsWith("automation."))
        .forEach((id) => delete hass.states[id]);
      return hass;
    })(),
    width: 390,
    play: async (ctx) => {
      await fits("Automations", "0")(ctx);
      expect(rowsText(ctx.canvasElement)).not.toContain("off");
    },
  },
);

/** On the narrowest phone names wrap and nothing is cut off. */
export const Narrow = story(BEHIND, {
  hass: moreHass(),
  width: 320,
  play: fits("Automations", "25", "Backup", "System"),
});
