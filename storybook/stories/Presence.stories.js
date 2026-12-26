import { expect } from "storybook/test";

import { moreHass } from "../src/home/more.js";
import { deepAll, deepText, fits, shows } from "../src/shows.js";
import { story } from "../src/story.js";
import { makeHass } from "../src/hass.js";

export default {
  title: "Cards/Status & Data/Presence",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Who's home — person tiles with a summary.",
      },
    },
  },
};

const robin = (state) => makeHass({ change: { "person.robin": { state } } });
const NOBODY = makeHass({
  change: {
    "person.robin": { state: "not_home" },
    "person.sam": { state: "not_home" },
  },
});

/** No `people` given — auto-collects every `person.*`. Nobody home. */
export const NobodyHome = story(
  { type: "custom:fibbers-presence" },
  { hass: NOBODY },
);

/** One of two home — Sam's icon is lit and the summary counts them. */
export const SomeoneHome = story(
  {
    type: "custom:fibbers-presence",
    people: ["person.sam", "person.robin"],
  },
  { hass: robin("not_home") },
);

/** Explicit single-person list — one row, not home yet (away state). */
export const OnePerson = story(
  {
    type: "custom:fibbers-presence",
    people: ["person.robin"],
  },
  { hass: robin("not_home") },
);

/** `title: false` drops the "Presence" header, leaving only the count and the rows. */
export const WithoutTitle = story(
  {
    type: "custom:fibbers-presence",
    title: false,
    people: ["person.sam", "person.robin"],
  },
  { hass: robin("not_home") },
);

/** Home Assistant doesn't know where someone is, e.g. without a phone. That isn't offline. */
export const Unknown = story(
  { type: "custom:fibbers-presence", people: ["person.robin"] },
  { hass: robin("unknown"), play: shows("Unknown") },
);

const PEOPLE = {
  type: "custom:fibbers-presence",
  people: ["person.robin", "person.sam"],
  title: false,
  count: false,
};

const person = (id, state, attributes) => ({
  [id]: { entity_id: id, state, attributes },
});

/** Under a section heading of the page: `title: false` and `count: false` leave only the rows. */
export const OnlyRows = story(PEOPLE, {
  hass: moreHass(),
  width: 390,
  play: async (ctx) => {
    await fits("Robin", "Sam", "Home")(ctx);
    expect(deepAll(ctx.canvasElement, "h2")).toEqual([]);
    expect(deepText(ctx.canvasElement)).not.toContain("2 home");
    expect(
      deepAll(ctx.canvasElement, "li").map((el) =>
        deepText(el).replace(/\s+/g, " ").trim(),
      ),
    ).toEqual(["R Robin Home", "S Sam Home"]);
  },
});

/** One away, and one with a picture instead of the letter. */
export const AwayAndPicture = story(PEOPLE, {
  hass: moreHass({
    change: {
      ...person("person.robin", "not_home", { friendly_name: "Robin" }),
      ...person("person.sam", "home", {
        friendly_name: "Sam",
        entity_picture:
          "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44'%3E%3Crect width='44' height='44' fill='%2374b98a'/%3E%3C/svg%3E",
      }),
    },
  }),
  width: 390,
  play: async (ctx) => {
    await fits("Robin", "Away", "Sam", "Home")(ctx);
    expect(
      deepAll(ctx.canvasElement, "li").map((el) =>
        deepText(el).replace(/\s+/g, " ").trim(),
      ),
    ).toEqual(["R Robin Away", "Sam Home"]);
  },
});

/** Offline, and an id that doesn't exist: the word instead of Home or Away. */
export const OfflineAndWrongId = story(
  { ...PEOPLE, people: ["person.robin", "person.robim"] },
  {
    hass: moreHass({
      change: person("person.robin", "unavailable", { friendly_name: "Robin" }),
    }),
    width: 390,
    play: fits("Robin", "Offline", "robim", "Not available"),
  },
);

/** On the narrowest phone. */
export const Narrow = story(PEOPLE, {
  hass: moreHass(),
  width: 320,
  play: fits("Robin", "Sam", "Home"),
});
