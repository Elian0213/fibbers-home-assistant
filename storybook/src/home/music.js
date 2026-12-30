/* What plays and the alarm of the invented household: the states of the Music page, of
 * "Playing and alarm" on the Home page, and of the Alarm and Radio stations windows. */

const STATIONS = [
  "Radio One",
  "Radio Two",
  "Jazz Corner",
  "Harbor FM",
  "Classic Bay",
  "Night Waves",
  "Old Town Radio",
  "Pop Garden",
  "River FM",
  "Rock Yard",
  "Soul Street",
  "Morning Air",
  "City Beats",
  "Folk Hour",
  "Late Lounge",
  "Sunday FM",
  "Hill Radio",
  "Kids Corner",
];

// MediaPlayerEntityFeature: pause 1, volume 4, previous 16, next 32, on 128, off 256, play 16384.
const PLAYS = 1 + 16 + 32 + 16384;

export const states = {
  "media_player.living_room": {
    state: "playing",
    attributes: {
      friendly_name: "Living room",
      media_title: "Radio One",
      media_artist: "Live radio",
      media_content_type: "music",
      volume_level: 0.25,
      supported_features: PLAYS + 4 + 8,
    },
  },
  "media_player.apple_tv": {
    state: "paused",
    attributes: {
      friendly_name: "Apple TV",
      media_title: "A film",
      media_content_type: "movie",
      supported_features: PLAYS,
    },
  },
  "media_player.television": {
    state: "off",
    attributes: {
      friendly_name: "Television",
      device_class: "tv",
      supported_features: 128 + 256,
    },
  },
  "input_select.radio_station": {
    state: "Radio One",
    attributes: {
      friendly_name: "Radio stations",
      icon: "solar:soundwave-bold-duotone",
      options: STATIONS,
    },
  },
  "input_boolean.alarm": {
    state: "off",
    attributes: { friendly_name: "Alarm" },
  },
  "input_datetime.alarm_time": {
    state: "07:30:00",
    attributes: { friendly_name: "Alarm time", has_time: true },
  },
  "input_select.alarm_days": {
    state: "Every day",
    attributes: {
      friendly_name: "Alarm days",
      options: ["Every day", "Workdays", "Weekend"],
    },
  },
  "input_boolean.alarm_light": {
    state: "on",
    attributes: { friendly_name: "Alarm light" },
  },
  "input_datetime.alarm_light_start": {
    state: "07:15:00",
    attributes: { friendly_name: "Alarm light from", has_time: true },
  },
  "input_boolean.alarm_radio": {
    state: "on",
    attributes: { friendly_name: "Alarm radio" },
  },
  "input_select.alarm_station": {
    state: "Radio Two",
    attributes: { friendly_name: "Alarm station", options: STATIONS },
  },
  "input_number.alarm_volume": {
    state: "25",
    attributes: { friendly_name: "Alarm volume", min: 0, max: 100, step: 1 },
  },
};

/** The alarm with everything the Alarm window shows. */
export const ALARM = {
  type: "custom:fibbers-list",
  rows: [
    {
      kind: "alarm",
      enable: "input_boolean.alarm",
      time: "input_datetime.alarm_time",
      days: "input_select.alarm_days",
      light_enable: "input_boolean.alarm_light",
      light_start: "input_datetime.alarm_light_start",
      radio_enable: "input_boolean.alarm_radio",
      station: "input_select.alarm_station",
      volume: "input_number.alarm_volume",
      config_path: "/home/alarm",
    },
  ],
};

// These windows show what Home Assistant already has: they ask for nothing.
export const answers = {};
