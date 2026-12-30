import { expect, waitFor } from "storybook/test";

import { menu } from "../src/shows.js";
import { renderCard, story } from "../src/story.js";

export default {
  title: "Cards/Shell & Navigation/Nav",
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: "Bottom navigation bar pinned to the viewport.",
      },
    },
  },
};

const NAV = {
  type: "custom:fibbers-nav",
  tabs: [
    {
      name: "Home",
      icon: "solar:home-2-bold-duotone",
      path: "/dashboard-home/home",
    },
    {
      name: "Lights",
      icon: "solar:lightbulb-bolt-bold-duotone",
      path: "/dashboard-home/lights",
    },
    {
      name: "Music",
      icon: "solar:music-note-bold-duotone",
      path: "/dashboard-home/music",
    },
    { name: "TV", icon: "solar:tv-bold-duotone", path: "/dashboard-home/tv" },
    {
      name: "More",
      icon: "solar:menu-dots-bold-duotone",
      path: "/dashboard-home/more",
      badge: { entity: "update.home_assistant_core", when: "on" },
    },
  ],
};

/** Five tabs with a live notification badge on "More" (update pending). The bar renders
 * into the story iframe's document.body and pins to its bottom. */
export const Default = story(NAV);

/** A minimal two-tab bar — the card-picker stub config, no badges. */
export const TwoTabs = story({
  type: "custom:fibbers-nav",
  tabs: [
    { name: "Home", icon: "solar:home-2-bold-duotone", path: "/lovelace/0" },
    {
      name: "Lights",
      icon: "solar:lightbulb-bolt-bold-duotone",
      path: "/lovelace/1",
    },
  ],
});

/** `offset_bottom` lifts the whole bar above a companion-app tab strip. */
export const WithOffset = story({ ...NAV, offset_bottom: 48 });

/** `extra_bottom` pads the reserved view space so content clears the bar with room to spare. */
export const ExtraBottom = story({ ...NAV, extra_bottom: 24 });

/** `hide_ha_tabs: "header"` swaps HA's own view tabs for this bar as the sole navigation. */
export const HidesHaTabs = story({ ...NAV, hide_ha_tabs: "header" });

/** `theme: fibbers-global` paints the whole of Home Assistant — sidebar, header,
 * Settings and dialogs — in the Fibbers palette (not just the dashboard). Off-able:
 * any other value leaves HA's own theme alone. */
export const GlobalTheme = story({ ...NAV, theme: "fibbers-global" });

/** `more_info: true` replaces HA's more-info dialog with a Fibbers modal for
 * media players, climate, lights and numeric sensors (24h history); other domains
 * fall through to HA's dialog. */
export const MoreInfoModals = story({ ...NAV, more_info: true });

const block = (style) => {
  const el = document.createElement("div");
  el.style.cssText = style;
  return el;
};
const bottom = (el) => Math.round(el.getBoundingClientRect().bottom);

/** The card inside a transformed block taller than the window, as Lovelace has around
 * a view: `position: fixed` in there is caught by that block. The bar hangs in the body
 * and stays at the bottom of the window after scrolling; the plain fixed block beside
 * the card scrolls away. */
export const Pinned = {
  ...story(NAV),
  tags: ["!autodocs"],
  render: () => {
    const scroller = block("height:100vh;overflow-y:auto");
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", "View");
    const view = block("transform:translateZ(0);min-height:260vh");
    const caught = block("position:fixed;left:0;right:0;bottom:0;height:8px");
    caught.id = "caught";
    view.append(renderCard(NAV), caught);
    scroller.append(view);
    return scroller;
  },
  play: async ({ canvasElement }) => {
    const scroller = canvasElement.querySelector("[role=region]");
    await waitFor(() => expect(menu().querySelector("button")).toBeTruthy());
    scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) / 2;
    await waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(0));
    const bar = document.querySelector("#fibbers-nav");
    await expect(bar.parentElement).toBe(document.body);
    await expect(Math.abs(bottom(bar) - window.innerHeight)).toBeLessThan(2);
    await expect(
      bottom(canvasElement.querySelector("#caught")),
    ).toBeGreaterThan(window.innerHeight);
  },
};

// The part of Home Assistant that `hide_ha_tabs` writes its style into.
const haShell = () => {
  const panel = document.createElement("partial-panel-resolver");
  const root = document.createElement("hui-root");
  root.attachShadow({ mode: "open" }).innerHTML = `
    <div class="header" style="display:block">
      <ha-menu-button style="display:block"></ha-menu-button>
      <ha-tab-group style="display:block"></ha-tab-group>
      <div class="action-items"></div>
    </div>`;
  panel.append(root);
  return panel;
};

/** `hide_ha_tabs` against that part of Home Assistant: nothing without the option,
 * `true` hides only the tabs, `"header"` the whole header. One style however often the
 * page changes, written again when Home Assistant draws the header anew, and gone with
 * the last card. */
export const HidesHaTabsInShell = {
  ...story(NAV),
  tags: ["!autodocs"],
  render: () => {
    const stage = document.createElement("div");
    stage.append(haShell(), renderCard(NAV));
    return stage;
  },
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector("fibbers-nav");
    const panel = canvasElement.querySelector("partial-panel-resolver");
    const inRoot = (selector) =>
      panel.querySelector("hui-root").shadowRoot.querySelector(selector);
    const display = (selector) => getComputedStyle(inRoot(selector)).display;
    const styles = () =>
      panel
        .querySelector("hui-root")
        .shadowRoot.querySelectorAll("#fibbers-hide-tabs").length;

    await waitFor(() => expect(menu().querySelector("button")).toBeTruthy());
    await expect(styles()).toBe(0);
    await expect(display("ha-tab-group")).toBe("block");

    card.setConfig({ ...NAV, hide_ha_tabs: true });
    await waitFor(() => expect(display("ha-tab-group")).toBe("none"));
    await expect(display("ha-menu-button")).toBe("block");
    await expect(display(".action-items")).toBe("block");

    for (let i = 0; i < 20; i += 1)
      window.dispatchEvent(new Event("location-changed"));
    await new Promise((done) => {
      setTimeout(done, 150);
    });
    await expect(styles()).toBe(1);

    panel.querySelector("hui-root").remove();
    panel.append(haShell().firstElementChild);
    await waitFor(() => expect(display("ha-tab-group")).toBe("none"));
    await expect(styles()).toBe(1);

    card.setConfig({ ...NAV, hide_ha_tabs: "header" });
    await waitFor(() => expect(display(".header")).toBe("none"));

    card.remove();
    await waitFor(() => expect(styles()).toBe(0));
    await expect(display(".header")).toBe("block");
    await expect(display("ha-tab-group")).toBe("block");
  },
};

const FINANCE_ICONS = ["sun", "wallet-money", "calendar", "card", "home-2"];

/** Five tabs at 360 px: every name readable, on one line, inside its tab. */
const fiveNames = (names) => ({
  ...story({
    type: "custom:fibbers-nav",
    tabs: names.map((name, i) => ({
      name,
      icon: `solar:${FINANCE_ICONS[i]}-bold-duotone`,
      path: `/finance/${i}`,
    })),
  }),
  parameters: {
    viewport: {
      options: {
        small: { name: "360 px", styles: { width: "360px", height: "740px" } },
      },
    },
  },
  globals: { viewport: { value: "small" } },
  play: async () => {
    let labels;
    await waitFor(() => {
      labels = [...menu().querySelectorAll(".tabc > span")];
      expect(labels).toHaveLength(names.length);
    });
    const wrong = labels.filter((label) => {
      const text = document.createRange();
      text.selectNodeContents(label);
      const box = text.getBoundingClientRect();
      const tab = label.closest("button").getBoundingClientRect();
      return (
        parseFloat(getComputedStyle(label).fontSize) < 12 ||
        text.getClientRects().length > 1 ||
        box.left < tab.left ||
        box.right > tab.right
      );
    });
    await expect(wrong.map((label) => label.textContent)).toEqual([]);
  },
});

/** The finance pages in English. */
export const FinanceNames = fiveNames([
  "Today",
  "Plan",
  "Past",
  "Accounts",
  "Home",
]);

/** And in Dutch, with the longest name. */
export const FinanceNamesDutch = fiveNames([
  "Vandaag",
  "Plan",
  "Verleden",
  "Rekeningen",
  "Thuis",
]);

const lit = () =>
  [...menu().querySelectorAll("[aria-current=page]")].map((tab) =>
    tab.textContent.trim(),
  );
const pill = () => getComputedStyle(menu().querySelector(".ind")).opacity;

/** From Home to a page behind More: the tab that has it in `pages` is lit, and none on a page
 * that belongs to none. */
export const PagesOfATab = {
  ...story({
    ...NAV,
    tabs: NAV.tabs.map((tab) =>
      tab.name === "More" ? { ...tab, pages: ["/dashboard-home/alarm"] } : tab,
    ),
  }),
  tags: ["!autodocs"],
  play: async () => {
    const start = window.location.href;
    const go = (path) => {
      window.history.replaceState(null, "", path);
      window.dispatchEvent(new Event("location-changed"));
    };
    await waitFor(() => expect(menu().querySelector("button")).toBeTruthy());
    const dutch = import.meta.env.STORYBOOK_LANG === "nl";
    await expect(document.getElementById("fibbers-nav").ariaLabel).toBe(
      dutch ? "Pagina's" : "Pages",
    );
    try {
      go("/dashboard-home/home");
      await expect(lit()).toEqual(["Home"]);
      go("/dashboard-home/alarm");
      await expect(lit()).toEqual(["More"]);
      go("/dashboard-home/home");
      go("/dashboard-home/kitchen");
      await expect(lit()).toEqual([]);
      await waitFor(() => expect(pill()).toBe("0"));

      // The arrow keys go on from the tab with the focus, a swipe from the one under the finger.
      const music = menu().querySelectorAll("button")[2];
      music.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
      await expect(lit()).toEqual(["TV"]);
      go("/dashboard-home/kitchen");
      const { left, width, top } = music.getBoundingClientRect();
      const touch = (type, x) =>
        music.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 1,
            pointerType: "touch",
            clientX: x,
            clientY: top + 10,
          }),
        );
      touch("pointerdown", left + width / 2);
      touch("pointermove", left + width);
      touch("pointermove", left + width * 1.5);
      touch("pointerup", left + width * 1.5);
      await expect(lit()).toEqual(["TV"]);
    } finally {
      go(start);
    }
  },
};
