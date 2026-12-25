import { expect } from "storybook/test";

import { lightsHass } from "../src/home/lights.js";
import { deepAll, fits, shows } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Cards/Shell & Navigation/Greeting",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The title of the home page: the time of day, and who is home. Invented household.",
      },
    },
  },
};

const GREETING = {
  type: "custom:fibbers-greeting",
  people: ["person.robin", "person.sam"],
};
const away = { state: "not_home", attributes: { friendly_name: "Sam" } };

/** Both are home, on the right of the title. */
export const Home = story(GREETING, {
  hass: lightsHass(),
  width: 374,
  play: async (ctx) => {
    await fits("Robin and Sam are home")(ctx);
    const [title] = deepAll(ctx.canvasElement, "h1");
    expect(getComputedStyle(title).fontSize).toBe("24px");
  },
});

/** One of them. */
export const OneHome = story(GREETING, {
  hass: lightsHass({ "person.sam": away }),
  width: 374,
  play: fits("Robin is home"),
});

/** Nobody. */
export const NobodyHome = story(GREETING, {
  hass: lightsHass({
    "person.sam": away,
    "person.robin": { state: "not_home", attributes: {} },
  }),
  width: 374,
  play: fits("Nobody home"),
});

/** Without `people`: everyone Home Assistant knows. */
export const Everyone = story(
  { type: "custom:fibbers-greeting" },
  { hass: lightsHass(), play: shows("Robin and Sam are home") },
);

/** With a name after the greeting. */
export const Named = story(
  { ...GREETING, name_from: "person.robin" },
  { hass: lightsHass(), play: shows(", Robin", "Robin and Sam are home") },
);

/** Too narrow for one line: who is home goes under the title. */
export const Narrow = story(GREETING, {
  hass: lightsHass(),
  width: 171,
  play: fits("Robin and Sam are home"),
});

/** A person that doesn't exist: the id and the option it came from. */
export const WrongId = story(
  { type: "custom:fibbers-greeting", people: ["person.alex"] },
  {
    hass: lightsHass(),
    width: 374,
    play: fits("person.alex doesn't exist (option people)"),
  },
);
