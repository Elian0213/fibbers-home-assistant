/* The Home Assistant most stories render against: the invented household of home/, with what
 * the single-card stories need on top of it. */
import { fakeHass } from "./fake-hass.js";
import { states as alert } from "./home/alert.js";
import { PEOPLE, states as lights } from "./home/lights.js";
import { states as music } from "./home/music.js";
import { states as tiles } from "./home/tiles.js";
import { answers as forecast, states as weather } from "./home/weather.js";

const ago = (minutes) => new Date(Date.now() - minutes * 6e4).toISOString();
const more = ({ state, attributes }, extra, to = state) => ({
  state: to,
  attributes: { ...attributes, ...extra },
});

const picture = (from, to) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23${from}'/%3E%3Cstop offset='1' stop-color='%23${to}'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='300' height='300' rx='24' fill='url(%23g)'/%3E%3C/svg%3E`;

const WHITES = { min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6535 };
const COLOURS = { supported_color_modes: ["hs", "color_temp"], ...WHITES };
const warm = (name, brightness) => ({
  state: "on",
  attributes: {
    friendly_name: name,
    brightness,
    color_mode: "color_temp",
    color_temp_kelvin: 2700,
    rgb_color: [255, 167, 87],
    supported_color_modes: ["color_temp"],
  },
});

// Here the TV strip and the kitchen have colours, and the desk lamp warm and cool white.
const LIGHTS = {
  ...lights,
  "light.tv_strip": more(lights["light.tv_strip"], {
    ...COLOURS,
    color_mode: "hs",
    hs_color: [280, 72],
    rgb_color: [194, 71, 255],
  }),
  "light.kitchen": more(lights["light.kitchen"], {
    ...COLOURS,
    color_mode: "hs",
    hs_color: [140, 75],
    rgb_color: [64, 255, 128],
  }),
  "light.desk": more(lights["light.desk"], {
    supported_color_modes: ["color_temp"],
    ...WHITES,
  }),
  "light.spot_1": warm("Spot 1", 191),
  "light.spot_2": warm("Spot 2", 191),
  "light.spot_3": warm("Spot 3", 191),
  "light.reading_lamp": warm("Reading lamp", 150),
  "light.christmas_lights": {
    state: "on",
    attributes: {
      friendly_name: "Christmas lights",
      supported_color_modes: ["onoff"],
      color_mode: "onoff",
    },
  },
};

const thermostat = (name, state, action, attributes) => ({
  state,
  attributes: {
    friendly_name: `${name} thermostat`,
    target_temp_step: 0.5,
    min_temp: 5,
    max_temp: 30,
    hvac_modes: ["off", "heat", "cool", "auto"],
    hvac_action: action,
    ...attributes,
  },
});
const CLIMATE = {
  "climate.living_room": thermostat("Living room", "heat", "heating", {
    current_temperature: 21.4,
    temperature: 21,
  }),
  "climate.bedroom": thermostat("Bedroom", "cool", "cooling", {
    current_temperature: 24.2,
    temperature: 21,
  }),
  "climate.kitchen": thermostat("Kitchen", "heat", "idle", {
    current_temperature: 21,
    temperature: 21,
  }),
  "climate.attic": thermostat("Attic", "off", "off", {
    current_temperature: 19,
    temperature: 18,
  }),
  "climate.hall": thermostat("Hall", "heat_cool", "idle", {
    current_temperature: 21.5,
    target_temp_low: 19,
    target_temp_high: 24,
    hvac_modes: ["off", "heat", "cool", "heat_cool", "auto"],
  }),
  "climate.garage": {
    state: "unavailable",
    attributes: { friendly_name: "Garage thermostat" },
  },
};

const APPS = ["Films", "Series", "Video", "Music", "News", "Sport"];
const STATIONS = ["Radio One", "Jazz Corner", "Harbor FM", "Line-in"];
// MediaPlayerEntityFeature: pause, volume, mute, previous, next, source, step and play.
const SPEAKER = 19517;
const speaker = (name, state, station, attributes) => ({
  state,
  attributes: {
    friendly_name: name,
    media_title: station,
    media_artist: "Live radio",
    media_content_type: "music",
    source: station,
    source_list: STATIONS,
    supported_features: SPEAKER,
    ...attributes,
  },
});
// The Apple TV while a film plays. It can be told a volume and reports none.
const film = more(
  music["media_player.apple_tv"],
  {
    app_name: "Films",
    source: "Films",
    source_list: APPS,
    // Without seeking.
    supported_features: 450485,
  },
  "playing",
);
const MEDIA = {
  ...Object.fromEntries(
    Object.entries(music).filter(([id]) => id.startsWith("media_player.")),
  ),
  "media_player.apple_tv": more(film, {
    entity_picture: picture("74b98a", "17281c"),
    media_position: 912,
    media_duration: 3120,
    supported_features: 450487,
  }),
  // An app that tells neither where it is nor how long it lasts.
  "media_player.apple_tv_no_timeline": film,
  "media_player.television": {
    state: "on",
    attributes: {
      friendly_name: "Television",
      device_class: "tv",
      volume_level: 0.27,
      is_volume_muted: false,
      supported_features: 155581,
    },
  },
  "media_player.kitchen": speaker("Kitchen", "playing", "Jazz Corner", {
    entity_picture: picture("e8a33d", "3a2b12"),
    volume_level: 0.35,
    is_volume_muted: false,
  }),
  "media_player.bedroom": speaker("Bedroom", "paused", "Classic Bay", {
    volume_level: 0.18,
  }),
  "media_player.hall": speaker("Hall", "playing", "Radio One", {
    volume_level: 0.3,
    group_members: ["media_player.living_room", "media_player.hall"],
    // With grouping.
    supported_features: 543933,
  }),
  "media_player.attic": {
    state: "unavailable",
    attributes: { friendly_name: "Attic" },
  },
  "remote.apple_tv": { state: "on", attributes: { friendly_name: "Apple TV" } },
  "remote.television": {
    state: "on",
    attributes: { friendly_name: "Television" },
  },
  "remote.projector": {
    state: "on",
    attributes: { friendly_name: "Projector" },
  },
  "input_select.tv_picture_style": {
    state: "Film",
    attributes: {
      friendly_name: "Picture style",
      options: [
        "Personal",
        "Vivid",
        "Natural",
        "Film",
        "Monitor",
        "Game",
        "Night",
      ],
    },
  },
  "input_number.tv_backlight": {
    state: "70",
    attributes: {
      friendly_name: "Backlight",
      min: 0,
      max: 100,
      step: 1,
      unit_of_measurement: "%",
    },
  },
  "switch.tv_screen_off": {
    state: "off",
    attributes: { friendly_name: "Screen off" },
  },
};

const number = (name, state, min, max, step, unit) => ({
  state,
  attributes: {
    friendly_name: name,
    unit_of_measurement: unit,
    min,
    max,
    step,
  },
});
const moment = (name, state) => ({
  state,
  attributes: {
    friendly_name: name,
    has_time: state.includes(":"),
    has_date: state.includes("-"),
  },
});
// The alarm of the Music page, switched on, with a fade and a line about its last run.
const HELPERS = {
  ...Object.fromEntries(
    Object.entries(music).filter(([id]) => id.startsWith("input_")),
  ),
  "input_boolean.alarm": more(music["input_boolean.alarm"], {}, "on"),
  "input_number.alarm_fade": number("Alarm fade", "20", 0, 60, 1, "min"),
  "input_number.alarm_brightness": number(
    "Alarm brightness",
    "100",
    10,
    100,
    10,
    "%",
  ),
  "input_text.alarm_status": {
    state: "Radio started 07:30 · Radio Two",
    attributes: { friendly_name: "Alarm status", max: 255 },
  },
  "input_datetime.day_start": moment("Day starts at", "07:00:00"),
  "input_datetime.holiday_start": moment("Holiday", "2031-12-20"),
  "input_datetime.appointment": moment("Appointment", "2031-03-10 09:30:00"),
  "input_number.sunrise_duration": number(
    "Sunrise duration",
    "20",
    1,
    60,
    1,
    "min",
  ),
  "input_number.thermostat_offset": number(
    "Thermostat offset",
    "-1.5",
    -5,
    5,
    0.5,
    "°C",
  ),
  "number.printer_flow": number("Printer flow", "102", 50, 150, 1, "%"),
  "input_select.kitchen_colour": {
    state: "Warm white",
    attributes: {
      friendly_name: "Daytime colour",
      options: [
        "Warm white",
        "Cool white",
        "Daylight",
        "Red",
        "Orange",
        "Yellow",
        "Green",
        "Cyan",
        "Blue",
        "Purple",
        "Pink",
        "Magenta",
      ],
    },
  },
  "automation.lights_on_at_sunset": {
    state: "on",
    attributes: {
      friendly_name: "Lights on at sunset",
      last_triggered: ago(20 * 60),
    },
  },
};

const sensor = (name, state, unit) => ({
  state,
  attributes: {
    friendly_name: name,
    ...(unit && { unit_of_measurement: unit }),
  },
});
const time = (name, state) => ({
  state,
  attributes: { friendly_name: name, device_class: "timestamp" },
});
const SYSTEM = {
  "update.home_assistant_core": alert["update.home_assistant_core"],
  "sensor.living_room_temperature": {
    state: "21.4",
    attributes: {
      friendly_name: "Living room temperature",
      device_class: "temperature",
      unit_of_measurement: "°C",
    },
  },
  "sensor.backup_last": time("Last backup", ago(5 * 60)),
  "sensor.backup_next": time("Next backup", ago(-19 * 60)),
  "sensor.backup_none": time("Last backup", "unavailable"),
  "binary_sensor.backup_result": {
    state: "on",
    attributes: { friendly_name: "Backup failed", device_class: "problem" },
  },
  "sensor.server_cpu": sensor("Server CPU", "8", "%"),
  "sensor.server_temperature": sensor("Server temperature", "51.1", "°C"),
  "sensor.server_board": sensor("Server board", "unavailable", "°C"),
  "sensor.server_disk": sensor("Server disk", "20.9", "%"),
  "sensor.server_memory": sensor("Server memory", "34", "%"),
  "sensor.server_uptime": sensor("Server uptime", "2 days"),
  "sensor.system_monitor_last_boot": time("Last boot", ago(2 * 24 * 60)),
};

const HOUSEHOLD = {
  ...PEOPLE,
  ...LIGHTS,
  ...tiles,
  ...weather,
  ...CLIMATE,
  ...MEDIA,
  ...HELPERS,
  ...SYSTEM,
};

/**
 * A Home Assistant with the household in it. `change` changes states: a state, attributes or
 * both, and null takes one out. `bridge` is a home with Fibbers Bridge.
 */
export function makeHass({ change = {}, bridge = false } = {}) {
  const states = Object.fromEntries(
    Object.entries({ ...HOUSEHOLD, ...change }).map(([id, to]) => {
      const st = HOUSEHOLD[id] ?? { state: "", attributes: {} };
      // A scene's state is when it was last turned on.
      const changed = id.startsWith("scene.") ? st.state : ago(4);
      return [
        id,
        to && {
          last_changed: changed,
          last_updated: changed,
          ...st,
          ...to,
          attributes: { ...st.attributes, ...to.attributes },
        },
      ];
    }),
  );
  return {
    ...fakeHass(states, { answers: forecast, bridge }),
    // The touchpad finds the Apple TV of the bridge through the device of its player.
    entities: {
      "media_player.apple_tv": { device_id: "apple_tv" },
      "media_player.apple_tv_no_timeline": { device_id: "apple_tv" },
    },
  };
}

export const HASS = makeHass();
export const HASS_ALL_CLEAR = makeHass({
  change: {
    "light.bedroom": { state: "off" },
    "update.home_assistant_core": { state: "off" },
  },
});
export const HASS_BATT_LOW = makeHass({
  change: { "sensor.kitchen_battery": { state: "8" } },
});
