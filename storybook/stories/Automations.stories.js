import { expect, waitFor } from "storybook/test";

import { moreAutomations, moreHass } from "../src/home/more.js";
import { closeDialog, deepAll, deepText, press } from "../src/shows.js";
import { story } from "../src/story.js";

export default {
  title: "Windows/Automations",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Every automation with its switch: what is off first, then per category of Home Assistant. Invented household.",
      },
    },
  },
};

const ROW = {
  type: "custom:fibbers-rows",
  rows: [{ domain: "automation", name: "Automations" }],
};

const dialog = () => deepAll(document.body, "[role=dialog]");
const dialogText = () => dialog().map(deepText).join(" ").replace(/\s+/g, " ");
const inDialog = (selector) => dialog().flatMap((el) => deepAll(el, selector));
const switches = () => inDialog("[role=switch]");
const names = () => switches().map((el) => el.getAttribute("aria-label"));
const headings = () => inDialog("h3").map((el) => deepText(el).trim());

/** Open the window from its row, look, and close it again. */
const opened = (hass, look) =>
  story(ROW, {
    hass,
    width: 390,
    play: async (ctx) => {
      await press(ctx.canvasElement, "Automations");
      await look(ctx);
      await closeDialog();
    },
  });

const without = (hass, keep = () => false) => {
  Object.keys(hass.states)
    .filter((id) => id.startsWith("automation.") && !keep(id))
    .forEach((id) => delete hass.states[id]);
  return hass;
};

/** Filled: what is off first, then per category, then the ones without. */
export const Filled = opened(moreHass(), async () => {
  await waitFor(() => {
    const text = dialogText();
    [
      "25 automations",
      "1 is off",
      "Everything off when we leave",
      "Light in the morning",
      "Last ran",
      "minutes ago",
      "Never ran",
    ].forEach((part) => expect(text).toContain(part));
  });
  expect(headings()).toEqual([
    "Off",
    "Alarm",
    "Kitchen",
    "Money",
    "Music",
    "Television",
    "Other",
  ]);
  expect(names().slice(0, 4)).toEqual([
    "Everything off when we leave",
    "Light in the morning",
    "Radio in the morning",
    "Light when I walk in",
  ]);
  expect(names()).toHaveLength(25);
  expect(dialogText()).not.toContain("Show");
});

/** A switch asks Home Assistant, and the row stays where it is. */
export const Switched = opened(moreHass(), async ({ canvasElement }) => {
  await waitFor(() => expect(names()).toHaveLength(25));
  const card = canvasElement.querySelector("fibbers-rows");
  const [first] = switches();
  expect(first.getAttribute("aria-checked")).toBe("false");
  first.click();
  expect(card.hass.calls).toEqual([
    [
      "homeassistant.toggle",
      { entity_id: "automation.everything_off_when_we_leave" },
    ],
  ]);
  card.hass = { ...card.hass };
  await waitFor(() => {
    const [again] = switches();
    expect(again.getAttribute("aria-checked")).toBe("true");
    expect(again.getAttribute("aria-busy")).toBeNull();
  });
  expect(names()[0]).toBe("Everything off when we leave");
});

/** More than 25: the rest comes with the button at the bottom. */
export const More = opened(moreHass({ change: moreAutomations }), async () => {
  await waitFor(() => expect(dialogText()).toContain("44 automations"));
  await waitFor(() => expect(names()).toHaveLength(25));
  const more = inDialog("button").find((el) =>
    deepText(el).includes("Show 19 more"),
  );
  more.click();
  await waitFor(() => expect(names()).toHaveLength(44));
  expect(dialogText()).not.toContain("Show");
});

/** Without categories in Home Assistant: off, and the rest together. */
export const NoCategories = opened(
  moreHass({
    answer: { "config/category_registry/list": () => [] },
  }),
  async () => {
    await waitFor(() => expect(names()).toHaveLength(25));
    expect(headings()).toEqual(["Off", "On"]);
  },
);

/** Everything on and no categories: one list without a heading. */
export const AllOn = opened(
  (() => {
    const hass = moreHass({
      answer: { "config/category_registry/list": () => [] },
    });
    hass.states["automation.everything_off_when_we_leave"].state = "on";
    return hass;
  })(),
  async () => {
    await waitFor(() => expect(names()).toHaveLength(25));
    expect(headings()).toEqual([]);
    expect(dialogText()).not.toContain("is off");
  },
);

/** One that Home Assistant can't reach: the word, without a switch. */
export const Offline = opened(
  (() => {
    const hass = moreHass();
    hass.states["automation.good_night"].state = "unavailable";
    return hass;
  })(),
  async () => {
    await waitFor(() => expect(names()).toHaveLength(24));
    expect(dialogText()).toContain("Good night Offline");
  },
);

/** Loading: Home Assistant hasn't said yet which category each one has. */
export const Loading = opened(
  moreHass({
    answer: { "config/category_registry/list": () => new Promise(() => {}) },
  }),
  async () => {
    await waitFor(() => expect(inDialog("[role=status]")).toHaveLength(1));
    expect(names()).toEqual([]);
  },
);

/** Couldn't load: say so, with a button to try again. */
export const Failed = opened(
  (() => {
    let tries = 0;
    return moreHass({
      answer: {
        "config/category_registry/list": () => {
          tries += 1;
          return tries === 1 ? Promise.reject(new Error("no")) : [];
        },
      },
    });
  })(),
  async () => {
    await waitFor(() =>
      expect(dialogText()).toContain("Couldn't load the automations."),
    );
    inDialog("button")
      .find((el) => deepText(el).includes("Try again"))
      .click();
    await waitFor(() => expect(names()).toHaveLength(25));
  },
);

/** No automations at all. */
export const NoData = opened(without(moreHass()), async () => {
  await waitFor(() => {
    expect(dialogText()).toContain("0 automations");
    expect(dialogText()).toContain("No automations");
  });
});

/** One automation: the title counts it as one. */
export const One = opened(
  without(moreHass(), (id) => id === "automation.good_night"),
  async () => {
    await waitFor(() => expect(dialogText()).toContain("1 automation"));
    expect(dialogText()).not.toContain("1 automations");
    await waitFor(() => expect(names()).toEqual(["Good night"]));
  },
);
