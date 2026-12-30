import { expect, waitFor } from "storybook/test";

import { fakeHass } from "../../src/fake-hass.js";
import { makeHass } from "../../src/hass.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Home/Value",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Sets a number or a thermostat: slide, or tap plus and minus. Invented household.",
      },
    },
  },
};

const number = (state, attributes) => ({ state, attributes });
const SUNRISE = {
  "input_number.sunrise": number("20", {
    friendly_name: "Sunrise takes",
    icon: "solar:hourglass-bold-duotone",
    min: 0,
    max: 60,
    step: 5,
    unit_of_measurement: "min",
  }),
};
const CARD = { type: "custom:fibbers-value", entity: "input_number.sunrise" };
const STEPPER = { ...CARD, mode: "stepper" };

/** Without a mode it's a slider. */
export const Slider = story(CARD, {
  hass: fakeHass(SUNRISE),
  play: fits("Sunrise takes", "20 min"),
});

/** The arrow keys move it too. */
export const SliderWithKeys = story(CARD, {
  hass: fakeHass(SUNRISE),
  play: async ({ canvasElement }) => {
    const [bar] = deepAll(canvasElement, "[role=slider]");
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    await shows("25 min")({ canvasElement });
  },
});

/** Plus and minus. Quick taps all count. */
export const Stepper = story(STEPPER, {
  hass: fakeHass(SUNRISE),
  play: async (ctx) => {
    await fits("Sunrise takes", "20 min")(ctx);
    const more = deepAll(ctx.canvasElement, "button").at(-1);
    more.click();
    more.click();
    more.click();
    await shows("35 min")(ctx);
  },
});

/** At its highest value plus does nothing more. */
export const AtItsHighest = story(STEPPER, {
  hass: fakeHass({
    "input_number.sunrise": { ...SUNRISE["input_number.sunrise"], state: "60" },
  }),
  play: async (ctx) => {
    await shows("60 min")(ctx);
    const more = deepAll(ctx.canvasElement, "button").at(-1);
    expect(more.getAttribute("aria-disabled")).toBe("true");
  },
});

/** A number of a device, with a step, a unit and a name of its own. */
export const OwnStep = story(
  { ...CARD, entity: "number.gain", step: 0.5, unit: "dB", name: "Gain" },
  {
    hass: fakeHass({ "number.gain": number("2", { min: -5, max: 5 }) }),
    play: fits("Gain", "2.0 dB"),
  },
);

/** On the narrowest phone. */
export const Narrow = story(STEPPER, {
  hass: fakeHass(SUNRISE),
  width: 304,
  play: fits("Sunrise takes", "20 min"),
});

export const Offline = story(CARD, {
  hass: fakeHass({
    "input_number.sunrise": {
      ...SUNRISE["input_number.sunrise"],
      state: "unavailable",
    },
  }),
  play: fits("Sunrise takes", "Offline"),
});

export const WrongId = story(
  { ...CARD, entity: "input_number.sunrize" },
  {
    hass: fakeHass(SUNRISE),
    play: fits("input_number.sunrize doesn't exist (option entity)"),
  },
);

const climate = (name) => ({
  type: "custom:fibbers-value",
  entity: `climate.${name}`,
});

/** A thermostat: what it is now, what it should be and the mode. */
export const Thermostat = story(climate("living_room"), {
  hass: makeHass(),
  play: async (ctx) => {
    await fits("Living room", "Now 21.4°, heating", "21°")(ctx);
    const [, more] = deepAll(ctx.canvasElement, "[role=group] button");
    more.click();
    more.click();
    await shows("22°")(ctx);
    await press(ctx.canvasElement, "Off");
    await waitFor(() =>
      expect(
        deepText(deepAll(ctx.canvasElement, "[aria-pressed=true]")[0]).trim(),
      ).toBe("Off"),
    );
  },
});

/** A thermostat with a lowest and a highest temperature has no plus and minus. */
export const ThermostatRange = story(climate("hall"), {
  hass: makeHass(),
  play: async (ctx) => {
    await fits("Now 21.5°, idle", "19° – 24°", "Heat and cool")(ctx);
    expect(
      deepAll(ctx.canvasElement, "button").filter((b) => !b.ariaPressed),
    ).toEqual([]);
  },
});

export const ThermostatOff = story(climate("attic"), {
  hass: makeHass(),
  play: fits("Now 19°, off", "18°"),
});

export const ThermostatNarrow = story(climate("living_room"), {
  hass: makeHass(),
  width: 171,
  play: fits("Living room", "21°", "Heat"),
});

export const ThermostatOffline = story(climate("garage"), {
  hass: makeHass(),
  play: fits("Garage thermostat", "Offline"),
});
