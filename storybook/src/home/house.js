/* The helpers and sensors behind the pages Alarm, Kitchen and System of the invented household. */
const helper = (state, name, attributes = {}) => ({
  state,
  attributes: { friendly_name: name, ...attributes },
});
const amount = (state, name, unit, max = 100, step = 1) =>
  helper(String(state), name, {
    unit_of_measurement: unit,
    min: 0,
    max,
    step,
  });
const battery = (pct, name) =>
  helper(String(pct), name, {
    device_class: "battery",
    unit_of_measurement: "%",
  });
const COLORS = { options: ["Cool white", "Warm white", "Orange"] };

export const states = {
  "input_number.sunrise_minutes": amount(20, "Sunrise takes", "min", 60, 5),
  "input_number.sunrise_brightness": amount(100, "Brightness at the end", "%"),
  "input_number.reading_lamp_earlier": amount(5, "Reading lamp", "min", 30, 5),
  "input_boolean.wake_bedroom": helper("on", "Bedroom strip"),
  "input_boolean.wake_hall": helper("on", "Hall lamp"),
  "input_boolean.wake_reading": helper("on", "Reading lamp"),
  "input_boolean.wake_kitchen": helper("off", "Kitchen strip"),

  "input_select.kitchen_part": helper("By day", "Part of the day", {
    options: ["By day", "At night"],
  }),
  "input_datetime.kitchen_day_from": helper("07:00:00", "Day starts at", {
    has_time: true,
  }),
  "input_number.kitchen_day_brightness": amount(100, "Brightness by day", "%"),
  "input_select.kitchen_day_color": helper(
    "Cool white",
    "Color by day",
    COLORS,
  ),
  "input_datetime.kitchen_night_from": helper("22:30:00", "Night starts at", {
    has_time: true,
  }),
  "input_number.kitchen_night_brightness": amount(
    10,
    "Brightness at night",
    "%",
  ),
  "input_select.kitchen_night_color": helper(
    "Orange",
    "Color at night",
    COLORS,
  ),
  "input_number.kitchen_stays_on": amount(5, "Stays on", "min", 30),
  "input_number.kitchen_darker_than": amount(40, "Darker than", "lx", 200, 5),

  "sensor.server_processor": amount(8, "Processor", "%"),
  "sensor.server_memory": amount(34, "Memory", "%"),
  "sensor.server_temperature": helper("51", "Temperature", {
    device_class: "temperature",
    unit_of_measurement: "°C",
  }),
  "sensor.server_disk": amount(21, "Disk", "%"),
  "sensor.network_down": helper("2.1", "Download", {
    unit_of_measurement: "Mbit/s",
  }),
  "sensor.network_up": helper("0.3", "Upload", {
    unit_of_measurement: "Mbit/s",
  }),
  "sensor.hall_switch_battery": battery(92, "Hall switch"),
};

// They ask Home Assistant for nothing.
export const answers = {};
