import { story } from "../src/story.js";
import { HASS, HASS_ALL_CLEAR } from "../src/hass.js";

export default {
  title: "Cards/Rooms, Lights & Scenes/Room",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Room tile that computes its own light state.",
      },
    },
  },
};

/** 2 of 3 lights on — the tile glows, reads "2 of 3 on", shows the average
 * brightness along the bottom edge and the climate chip from two sensors. Tap opens
 * its sheet, hold opens the lamps, the corner key switches the whole room. */
export const Lit = story({
  type: "custom:fibbers-room",
  name: "Woonkamer",
  icon: "solar:sofa-2-bold-duotone",
  entities: ["light.tv_led_strip", "light.kitchen", "light.woonkamer_computer"],
  sheet: "woonkamer",
  temperature_entity: "sensor.hue_motion_sensor_1_temperature",
  humidity_entity: "sensor.woonkamer_luchtvochtigheid",
});

/** All configured lights on — reads "2 of 2 on", fully lit glow. */
export const AllOn = story({
  type: "custom:fibbers-room",
  name: "Keuken",
  icon: "solar:chef-hat-minimalistic-bold-duotone",
  entities: ["light.kitchen", "light.kitchen_lsc_led_strip"],
  sheet: "keuken",
});

/** All lights off but reachable — reads "Off", neutral surface. */
export const Off = story(
  {
    type: "custom:fibbers-room",
    name: "Slaapkamer",
    icon: "solar:bed-bold-duotone",
    entities: ["light.hue_go_1", "light.hue_lightstrip_plus_1"],
    sheet: "slaapkamer",
  },
  { hass: HASS_ALL_CLEAR },
);

/** Every light unavailable — full-contrast tile with an offline badge saying since
 * when; the power key is disabled. */
export const Offline = story(
  {
    type: "custom:fibbers-room",
    name: "Slaapkamer",
    icon: "solar:bed-bold-duotone",
    entities: ["light.hue_go_1", "light.hue_lightstrip_plus_1"],
    sheet: "slaapkamer",
  },
  { hass: HASS },
);
