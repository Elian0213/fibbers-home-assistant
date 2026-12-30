/* The kitchen sensor of the invented household: 20.4° inside, 17.5° last night, and motion
 * 34 times today. The answers follow the clock, so the pictures are the same at any hour. */
import { fakeHass } from "../fake-hass.js";

const MINUTE = 6e4;
const HOUR = 60 * MINUTE;

export const INSIDE = "sensor.kitchen_temperature";
export const MOTION = "binary_sensor.kitchen_motion";
export const MOTION_LIGHT = "input_boolean.kitchen_motion_light";

const ago = (minutes) => new Date(Date.now() - minutes * MINUTE).toISOString();
const entity = (id, state, attributes, minutes = 1) => ({
  entity_id: id,
  state,
  attributes,
  last_changed: ago(minutes),
  last_updated: ago(minutes),
});

export const states = {
  [INSIDE]: entity(INSIDE, "20.4", {
    friendly_name: "Kitchen temperature",
    device_class: "temperature",
    state_class: "measurement",
    unit_of_measurement: "°C",
  }),
  [MOTION]: entity(
    MOTION,
    "off",
    { friendly_name: "Kitchen motion", device_class: "motion" },
    4,
  ),
  "sensor.kitchen_illuminance": entity("sensor.kitchen_illuminance", "2", {
    friendly_name: "Kitchen sensor Light",
    device_class: "illuminance",
    unit_of_measurement: "lx",
  }),
  "sensor.kitchen_battery": entity("sensor.kitchen_battery", "86", {
    friendly_name: "Kitchen sensor Battery",
    device_class: "battery",
    unit_of_measurement: "%",
  }),
  [MOTION_LIGHT]: entity(MOTION_LIGHT, "on", {
    friendly_name: "Light on when I walk in",
  }),
};

/** `hass.entities`, `hass.devices` and `hass.areas`: one device in the kitchen. */
const part = (id, name) => ({
  entity_id: id,
  device_id: "kitchen_sensor",
  name,
});
export const entities = {
  [INSIDE]: { ...part(INSIDE, "Temperature"), display_precision: 1 },
  [MOTION]: part(MOTION, "Motion"),
  "sensor.kitchen_illuminance": part("sensor.kitchen_illuminance", "Light"),
  "sensor.kitchen_battery": {
    ...part("sensor.kitchen_battery", "Battery"),
    entity_category: "diagnostic",
  },
};
export const devices = {
  kitchen_sensor: { name: "Kitchen sensor", area_id: "kitchen" },
};
export const areas = { kitchen: { area_id: "kitchen", name: "Kitchen" } };

// Per hour of the day: cold from midnight to five, warm in the afternoon.
const DAY = [
  [0, 17.5],
  [5, 17.5],
  [8, 18.4],
  [8.75, 17.9],
  [10, 19.4],
  [13, 20.7],
  [20, 20.7],
  [24, 17.5],
];
const inside = (time) => {
  const at = new Date(time);
  const hour = at.getHours() + at.getMinutes() / 60;
  const next = DAY.findIndex(([h]) => h > hour);
  const [h0, v0] = DAY[next - 1];
  const [h1, v1] = DAY[next];
  return v0 + ((v1 - v0) * (hour - h0)) / (h1 - h0);
};
const USUAL = 19.6;
const average =
  Array.from({ length: 24 }, (_, hour) =>
    inside(new Date(2031, 2, 3, hour).getTime()),
  ).reduce((sum, v) => sum + v, 0) / 24;

/** A measurement every quarter of an hour, the last one a minute ago. */
function insideHistory(msg) {
  const start = Date.parse(msg.start_time);
  const end = Date.parse(msg.end_time);
  const quarter = 15 * MINUTE;
  const rows = [{ s: inside(start).toFixed(1), lu: start / 1000 }];
  for (
    let t = Math.ceil(start / quarter) * quarter;
    t < end - MINUTE;
    t += quarter
  )
    rows.push({ s: inside(t).toFixed(1), lu: t / 1000 });
  rows.push({ s: states[INSIDE].state, lu: (end - MINUTE) / 1000 });
  return rows;
}

/** An hour of statistics for each of the last 30 days, 19.6° on average. */
function insideStatistics(msg) {
  const end = Math.floor(Date.parse(msg.end_time) / HOUR) * HOUR;
  return Array.from({ length: 30 * 24 }, (_, n) => {
    const start = end - (30 * 24 - n) * HOUR;
    const mean = inside(start) - average + USUAL;
    return {
      start,
      end: start + HOUR,
      mean,
      min: mean - 0.3,
      max: mean + 0.3,
    };
  });
}

// Where in the day the 31 earlier times fall: breakfast, lunch and the evening.
const EARLIER = [
  ...Array.from({ length: 9 }, (_, n) => 0.28 + n * 0.012),
  ...Array.from({ length: 4 }, (_, n) => 0.52 + n * 0.015),
  ...Array.from({ length: 18 }, (_, n) => 0.78 + n * 0.012),
];
const LAST = [49, 28, 4];

/** 34 times since midnight, the last ones 49, 28 and 4 minutes ago. */
function motionHistory(msg) {
  const start = Date.parse(msg.start_time);
  const end = Date.parse(msg.end_time);
  const room = end - start > 2 * HOUR;
  const span = room ? end - start - HOUR : end - start;
  const times = [
    ...EARLIER.map((share) => start + share * span),
    ...LAST.map((minutes, n) =>
      room ? end - minutes * MINUTE : end - (span * (3 - n)) / 200,
    ),
  ];
  return [
    { s: "off", lu: start / 1000 },
    ...times.flatMap((time) => [
      { s: "on", lu: time / 1000 },
      { s: "off", lu: time / 1000 + 1 },
    ]),
  ];
}

/** Dark, light around noon, and dark again. */
const lightHistory = (msg) => {
  const start = Date.parse(msg.start_time) / 1000;
  return Array.from({ length: 25 }, (_, i) => ({
    s: String(
      Math.round(2 + 118 * Math.max(0, Math.sin(((i - 7) / 12) * Math.PI))),
    ),
    lu: start + i * 3600,
  }));
};

const HISTORY = {
  [INSIDE]: insideHistory,
  [MOTION]: motionHistory,
  "sensor.kitchen_illuminance": lightHistory,
};

/** What the tile and the two windows ask Home Assistant. */
export const answers = {
  "history/history_during_period": (msg) =>
    Object.fromEntries(
      msg.entity_ids.map((id) => [id, HISTORY[id]?.(msg) ?? []]),
    ),
  "recorder/statistics_during_period": (msg) =>
    Object.fromEntries(
      msg.statistic_ids
        .filter((id) => id === INSIDE)
        .map((id) => [id, insideStatistics(msg)]),
    ),
};

/** A stand-in for how Home Assistant itself writes a state, in English. */
const formatEntityState = (st) => {
  if (st.attributes.device_class === "motion")
    return st.state === "on" ? "Detected" : "Clear";
  return st.state;
};

/**
 * A Home Assistant with only the kitchen sensor in it. `change` changes states, null takes one
 * out; `answer` replaces what a question gets. A toggle changes the state and `onChange` hears
 * of the new Home Assistant, as a page would.
 */
export function tilesHass({
  change = {},
  answer = {},
  onChange,
  clock = "24",
} = {}) {
  const all = structuredClone({ ...states, ...change });
  Object.keys(all).forEach((id) => all[id] ?? delete all[id]);
  const asked = { ...answers, ...answer };
  const base = fakeHass();
  const hass = {
    ...base,
    // The clock of the profile in Home Assistant.
    locale: { ...base.locale, time_format: clock },
    states: all,
    entities,
    devices,
    areas,
    formatEntityState,
    callService: (domain, service, data = {}) => {
      const st = all[data.entity_id];
      if (st && service === "toggle")
        all[data.entity_id] = {
          ...st,
          state: st.state === "on" ? "off" : "on",
        };
      onChange?.({ ...hass, states: { ...all } });
    },
    callWS: async (msg) => asked[msg.type]?.(msg) ?? {},
  };
  return hass;
}
