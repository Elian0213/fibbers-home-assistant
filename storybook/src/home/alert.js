/* What needs someone on the home pages: a battery, a lamp and three updates. */
import { makeHass } from "../hass.js";

const BATTERY = "sensor.dimmer_switch_battery";

export const states = {
  [BATTERY]: {
    state: "1",
    attributes: {
      friendly_name: "Dimmer switch Battery",
      device_class: "battery",
      unit_of_measurement: "%",
    },
  },
  "light.bedroom": {
    state: "unavailable",
    attributes: { friendly_name: "Bedroom lamp" },
  },
  "update.home_assistant_core": {
    state: "on",
    attributes: {
      friendly_name: "Home Assistant Core",
      title: "Home Assistant",
    },
  },
  "update.radio_one": {
    state: "on",
    attributes: { friendly_name: "Radio One" },
  },
  "update.hall_sensor": {
    state: "on",
    attributes: { friendly_name: "Hall sensor" },
  },
};

export const answers = {};

/** The registries of Home Assistant: the battery belongs to the dimmer switch. */
export const hass = {
  entities: { [BATTERY]: { device_id: "dimmer_switch" } },
  devices: { dimmer_switch: { name: "Dimmer switch" } },
};

export const ALERT = {
  type: "custom:fibbers-alert",
  variant: "compact",
  checks: [
    { type: "unavailable_lights" },
    { type: "low_battery", below: 20 },
    { type: "updates" },
  ],
};

/**
 * A Home Assistant with only these things in it. `patch` changes states, null takes one out.
 */
export function alertHass(patch = {}) {
  const base = makeHass();
  Object.keys(base.states).forEach((id) => delete base.states[id]);
  Object.entries({ ...states, ...patch }).forEach(([id, st]) => {
    if (st)
      base.states[id] = {
        entity_id: id,
        attributes: {},
        last_changed: "",
        last_updated: "",
        ...states[id],
        ...st,
      };
  });
  return {
    ...base,
    ...hass,
  };
}
