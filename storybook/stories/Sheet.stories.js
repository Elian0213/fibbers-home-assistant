import { expect, waitFor } from "storybook/test";

import { closeDialog, deepAll, deepText } from "../src/shows.js";
import { a11yTodo, inEnglish, story, renderCard } from "../src/story.js";

export default {
  title: "Cards/Shell & Navigation/Sheet",
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: "Hash-routed modal bottom sheet.",
      },
    },
  },
  // The next story starts at the page itself.
  beforeEach: () => closeDialog,
};

const ROOM = {
  type: "custom:fibbers-sheet",
  id: "demo-sheet",
  title: "Woonkamer",
  icon: "solar:sofa-2-bold-duotone",
  subtitle: "3 lampen · 21,4 °C",
  cards: [
    { type: "custom:fibbers-section", label: "Verlichting" },
    { type: "custom:fibbers-light-row", entity: "light.tv_led_strip" },
    { type: "custom:fibbers-light-row", entity: "light.kitchen" },
    { type: "custom:fibbers-light-row", entity: "light.hue_go_1" },
  ],
};

const MIXED = {
  type: "custom:fibbers-sheet",
  id: "demo-mixed",
  title: "Klimaat",
  icon: "solar:temperature-bold-duotone",
  cards: [
    { type: "custom:fibbers-section", label: "Verwarming" },
    { type: "custom:fibbers-climate", entity: "climate.woonkamer" },
    { type: "custom:fibbers-section", label: "Media" },
    { type: "custom:fibbers-media", entity: "media_player.woonkamer" },
  ],
};

const EMPTY = {
  type: "custom:fibbers-sheet",
  id: "demo-empty",
  title: "Leeg",
  icon: "solar:widget-bold-duotone",
  cards: [],
};

const sheet = () => document.querySelector("fibbers-window");
const step = () => window.history.state?.fibWindow ?? 0;
const opened = (title) =>
  waitFor(() => {
    expect(sheet()?.open).toBe(true);
    expect(deepText(deepAll(sheet(), "h2")[0]).trim()).toBe(title);
  });

/** The sheet card is invisible in the view; this story opens the modal via the URL hash,
 * with a section + three light rows rendered inside via `loadCardHelpers()`. */
export const Open = {
  ...story(ROOM),
  render: () => {
    const el = renderCard(ROOM);
    setTimeout(() => {
      window.location.hash = ROOM.id;
    }, 40);
    return el;
  },
  play: () => opened(ROOM.title),
};

/** A mixed sheet: sections wrapping a climate card and a media player, showing the
 * layer stacks any Fibbers cards it is handed. */
export const MixedContent = {
  ...story(MIXED),
  render: () => {
    const el = renderCard(MIXED);
    setTimeout(() => {
      window.location.hash = MIXED.id;
    }, 40);
    return el;
  },
  play: () => opened(MIXED.title),
};

/** An empty `cards: []` sheet still opens on its hash — the modal shell with its
 * title/icon header and no body content. */
export const Empty = {
  ...story(EMPTY),
  render: () => {
    const el = renderCard(EMPTY);
    setTimeout(() => {
      window.location.hash = EMPTY.id;
    }, 40);
    return el;
  },
  play: () => opened(EMPTY.title),
};

/** The inert summary tile the card picker shows for the otherwise-invisible sheet:
 * its icon, title, and the `opens on #<id>` hint. */
export const PickerPreview = {
  ...story(ROOM),
  render: () => {
    const el = renderCard(ROOM);
    el.preview = true;
    return el;
  },
};

const closed = (page) =>
  waitFor(() => {
    expect(sheet().open).toBe(false);
    expect([window.location.href, step()]).toEqual([page, 0]);
  });

/** Its address is the step in the history: back and the close button both lead to the page. A
 * window on top of it is a level deeper, and another address takes its place. */
export const ByAddress = {
  render: () => {
    const both = document.createElement("div");
    both.append(renderCard(ROOM), renderCard(EMPTY));
    return both;
  },
  ...inEnglish(async () => {
    const page = window.location.href;
    window.location.hash = ROOM.id;
    await opened("Woonkamer");
    window.history.back();
    await closed(page);

    window.location.hash = ROOM.id;
    await opened("Woonkamer");
    sheet().show({ heading: "Lamp", content: "" });
    await opened("Lamp");
    await waitFor(() => expect(step()).toBe(2));
    window.history.back();
    await opened("Woonkamer");
    expect(window.location.hash).toBe(`#${ROOM.id}`);

    window.location.hash = EMPTY.id;
    await opened("Leeg");
    window.history.back();
    await opened("Woonkamer");
    deepAll(sheet(), ".close")[0].click();
    // The browser may tell of an earlier address only now.
    window.dispatchEvent(new HashChangeEvent("hashchange", { newURL: page }));
    expect(sheet().open).toBe(false);
    await closed(page);
  }),
};

a11yTodo(Open);
