import { expect, waitFor } from "storybook/test";

import { menu } from "../src/shows.js";
import { story } from "../src/story.js";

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
      name: "Huis",
      icon: "solar:home-2-bold-duotone",
      path: "/dashboard-thuis/huis",
    },
    {
      name: "Licht",
      icon: "solar:lightbulb-bolt-bold-duotone",
      path: "/dashboard-thuis/licht",
    },
    {
      name: "Muziek",
      icon: "solar:music-note-bold-duotone",
      path: "/dashboard-thuis/muziek",
    },
    { name: "TV", icon: "solar:tv-bold-duotone", path: "/dashboard-thuis/tv" },
    {
      name: "Meer",
      icon: "solar:menu-dots-bold-duotone",
      path: "/dashboard-thuis/meer",
      badge: { entity: "update.home_assistant_core", when: "on" },
    },
  ],
};

/** Five tabs with a live notification badge on "Meer" (update pending). The bar renders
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

/** Light theme palette instead of the default Fibbers dark bar. */
export const LightTheme = story({ ...NAV, theme: "fibbers-light" });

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
