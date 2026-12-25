/* The More page of the invented household: its states and what its windows ask for. */
import { HASS } from "../hass.js";

const iso = (date) => date.toISOString();
const minutesAgo = (n) => iso(new Date(Date.now() - n * 6e4));
const today = (hours, minutes) => {
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return iso(date);
};
// The last time it was this day of this month.
const lastOn = (month, day) => {
  const now = new Date();
  const date = new Date(now.getFullYear(), month - 1, day, 9, 0);
  if (date > now) date.setFullYear(now.getFullYear() - 1);
  return iso(date);
};

const entity = (id, state, attributes = {}, changed = minutesAgo(4)) => ({
  entity_id: id,
  state,
  attributes,
  last_changed: changed,
  last_updated: changed,
});

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_");

// name, category, last ran, off
const AUTOMATIONS = [
  ["Everything off when we leave", "", lastOn(3, 2), true],
  ["Light in the morning", "alarm", today(7, 15)],
  ["Radio in the morning", "alarm", today(7, 30)],
  ["Light when I walk in", "kitchen", minutesAgo(4)],
  ["New pay period", "money", lastOn(2, 21)],
  ["Extra money came in", "money", lastOn(2, 26)],
  ["Radio off when we leave", "music", lastOn(3, 2)],
  ["Quieter at night", "music", lastOn(3, 1)],
  ["Film light when a film starts", "television", lastOn(2, 28)],
  ["Television off at night", "television", lastOn(3, 1)],
  ["Battery low message", "", lastOn(2, 12)],
  ["Christmas lights", "", null],
  ["Dishwasher is done", "", lastOn(3, 1)],
  ["Door open too long", "", lastOn(2, 19)],
  ["Dryer is done", "", lastOn(2, 27)],
  ["Good night", "", lastOn(3, 2)],
  ["Hall light at night", "", lastOn(3, 2)],
  ["Holiday", "", lastOn(1, 4)],
  ["Lights off at midnight", "", lastOn(3, 2)],
  ["Lights on at sunset", "", lastOn(3, 2)],
  ["Update message", "", lastOn(2, 24)],
  ["Washing machine is done", "", lastOn(2, 28)],
  ["Water the plants", "", lastOn(2, 25)],
  ["Welcome home", "", lastOn(3, 2)],
  ["Window open when it rains", "", lastOn(2, 9)],
];

const CATEGORIES = {
  alarm: "Alarm",
  kitchen: "Kitchen",
  money: "Money",
  music: "Music",
  television: "Television",
};

const automationStates = (found) =>
  Object.fromEntries(
    found.map(([name, , ran, off]) => {
      const id = `automation.${slug(name)}`;
      return [
        id,
        entity(id, off ? "off" : "on", {
          friendly_name: name,
          last_triggered: ran,
        }),
      ];
    }),
  );

const categoryOf = Object.fromEntries(
  AUTOMATIONS.map(([name, category]) => [`automation.${slug(name)}`, category]),
);

/** Nineteen more, for a list that is longer than one step. */
export const moreAutomations = automationStates(
  ["Living room", "Kitchen", "Hall", "Bedroom"]
    .flatMap((room) =>
      [
        "light off when nobody is there",
        "heating down at night",
        "window open message",
        "curtains at sunset",
        "smoke alarm message",
      ].map((what) => [`${room}: ${what}`, "", lastOn(2, 20)]),
    )
    .slice(0, 19),
);

/** The states of the More page, with the ids of the view. */
export const states = {
  "person.robin": entity("person.robin", "home", { friendly_name: "Robin" }),
  "person.sam": entity("person.sam", "home", { friendly_name: "Sam" }),
  "input_datetime.alarm_time": entity("input_datetime.alarm_time", "07:30:00", {
    friendly_name: "Alarm time",
    has_time: true,
    has_date: false,
  }),
  "input_boolean.kitchen_motion_light": entity(
    "input_boolean.kitchen_motion_light",
    "on",
    { friendly_name: "Kitchen light with motion" },
  ),
  "sensor.kitchen_temperature": entity("sensor.kitchen_temperature", "20.4", {
    friendly_name: "Kitchen temperature",
    device_class: "temperature",
    unit_of_measurement: "°C",
  }),
  "binary_sensor.kitchen_motion": entity(
    "binary_sensor.kitchen_motion",
    "off",
    {
      friendly_name: "Kitchen motion",
      device_class: "motion",
    },
  ),
  "sensor.backup_last_successful_automatic_backup": entity(
    "sensor.backup_last_successful_automatic_backup",
    today(4, 50),
    {
      friendly_name: "Last successful automatic backup",
      device_class: "timestamp",
    },
  ),
  ...automationStates(AUTOMATIONS),
};

/** What the windows of the More page ask Home Assistant. */
export const answers = {
  "config/category_registry/list": () =>
    Object.entries(CATEGORIES).map(([id, name]) => ({
      category_id: id,
      name,
      icon: null,
    })),
  "config/entity_registry/get_entries": (msg) =>
    Object.fromEntries(
      msg.entity_ids.map((id) => [
        id,
        {
          entity_id: id,
          categories: categoryOf[id] ? { automation: categoryOf[id] } : {},
        },
      ]),
    ),
};

/** `hass.entities` and `hass.areas` of the page: the rows read the room from them. */
export const entities = {
  "sensor.kitchen_temperature": { area_id: "kitchen" },
  "binary_sensor.kitchen_motion": { area_id: "kitchen" },
};
export const areas = { kitchen: { area_id: "kitchen", name: "Kitchen" } };

/** A stand-in for how Home Assistant itself writes a state, in English. */
export function formatEntityState(st) {
  const { device_class: kind, unit_of_measurement: unit } = st.attributes;
  const [domain] = st.entity_id.split(".");
  if (kind === "motion") return st.state === "on" ? "Detected" : "Clear";
  if (kind === "timestamp")
    return new Date(st.state).toLocaleString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  if (domain === "input_datetime") return st.state.slice(0, 5);
  if (st.state === "on") return "On";
  if (st.state === "off") return "Off";
  if (st.state === "home") return "Home";
  return unit ? `${st.state} ${unit}` : st.state;
}

/**
 * A Home Assistant with only this page in it. `calls` keeps what was sent; a toggle changes
 * the state, as Home Assistant would.
 */
export function moreHass({ change = {}, answer = {} } = {}) {
  const all = JSON.parse(JSON.stringify({ ...states, ...change }));
  Object.keys(all).forEach((id) => all[id] ?? delete all[id]);
  const asked = { ...answers, ...answer };
  const calls = [];
  return {
    ...HASS,
    states: all,
    entities,
    areas,
    devices: {},
    formatEntityState,
    calls,
    callService: (domain, service, data = {}) => {
      calls.push([`${domain}.${service}`, data]);
      const st = all[data.entity_id];
      if (st && service === "toggle")
        st.state = st.state === "on" ? "off" : "on";
    },
    callWS: async (msg) => asked[msg.type]?.(msg) ?? {},
  };
}
