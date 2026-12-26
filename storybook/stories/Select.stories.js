import { expect } from "storybook/test";

import { homeHass } from "../src/home-pages.js";
import { deepAll, deepText, fits } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Inputs & Controls/Select",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Option picker (chips or dropdown) for input_select and select.",
      },
    },
  },
};

/** Few options → a chip row (auto), the active option accented. */
export const Chips = story({
  type: "custom:fibbers-select",
  entity: "input_select.alarm_days",
  name: "Alarm days",
});

/** Many options → a self-styled dropdown (auto), never ha-select. */
export const Dropdown = story({
  type: "custom:fibbers-select",
  entity: "input_select.kitchen_colour",
  name: "Daytime colour",
  icon: "solar:palette-bold-duotone",
});

/** `mode: dropdown` forces the collapsed picker even for few options. */
export const DropdownForced = story({
  type: "custom:fibbers-select",
  entity: "input_select.alarm_days",
  name: "Alarm days",
  mode: "dropdown",
});

/** `mode: chips` with more options than `chips_max` (6): the first six, and a chip that
 * opens the window with all of them. */
export const ChipsForced = story({
  type: "custom:fibbers-select",
  entity: "input_select.tv_picture_style",
  name: "Picture style",
  icon: "solar:tv-bold-duotone",
  mode: "chips",
});

/** `chips_max: 3` tips the 7-option picker into dropdown via the auto threshold. */
export const ChipsMax = story({
  type: "custom:fibbers-select",
  entity: "input_select.tv_picture_style",
  name: "Picture style",
  chips_max: 3,
});

/** Missing / unavailable entity → the not-available placeholder. */
export const Unavailable = story({
  type: "custom:fibbers-select",
  entity: "input_select.does_not_exist",
  name: "Daytime colour",
});

const RADIO = {
  type: "custom:fibbers-select",
  entity: "input_select.radio_station",
  mode: "chips",
  chips_max: 5,
  header: false,
};

/** The radio of the Music page: under a section title, so without its own row and tile
 * (`header: false`). The first five with the icon, then "All 18". */
export const Stations = story(RADIO, {
  hass: homeHass(),
  play: async (ctx) => {
    await fits(
      "Radio One",
      "Radio Two",
      "Jazz Corner",
      "Harbor FM",
      "Classic Bay",
      "All 18",
    )(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Night Waves");
    const [picked] = deepAll(ctx.canvasElement, "button[aria-pressed=true]");
    await expect(picked.textContent).toContain("Radio One");
  },
});

/** With its own row: the name of the helper above the chips. */
export const StationsWithHeader = story(
  { ...RADIO, header: true },
  { hass: homeHass(), play: fits("Radio stations", "Radio One", "All 18") },
);

/** As many options as `chips_max`: all of them, and no chip for the rest. */
export const StationsAllFit = story(
  { ...RADIO, chips_max: 18 },
  {
    hass: homeHass(),
    play: async (ctx) => {
      await fits("Radio One", "Kids Corner")(ctx);
      await expect(deepText(ctx.canvasElement)).not.toContain("All 18");
    },
  },
);

/** A helper that doesn't exist: its id and the option it came from. */
export const WrongId = story(
  { ...RADIO, entity: "input_select.radio_stashun" },
  {
    hass: homeHass(),
    play: fits("input_select.radio_stashun doesn't exist (option entity)"),
  },
);

/** The chips in half a column. */
export const StationsNarrow = story(RADIO, {
  hass: homeHass(),
  width: 171,
  play: fits("Radio One", "Classic Bay", "All 18"),
});
