import { story, renderCard } from "../src/story.js";

export default {
  title: "Cards/Shell & Navigation/Back",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "Back control driven by a real navigation stack.",
      },
    },
  },
};

const BACK = {
  type: "custom:fibbers-back",
  fallback: "/dashboard-home/home",
  labels: {
    "/dashboard-home/home": "Home",
    "/dashboard-home/lights": "Lights",
  },
};

/** Reads a seeded navigation stack — "Back to Home" — instead of the bare fallback. */
export const Default = {
  ...story(BACK),
  render: () => {
    if (window.FIBBERS) {
      window.FIBBERS.nav.stack = [
        "/dashboard-home/home",
        "/dashboard-home/lights",
      ];
    }
    return renderCard(BACK);
  },
};

/** Cold deep-link with an empty stack: falls back to the `fallback` route's label. */
export const Fallback = {
  ...story(BACK),
  render: () => {
    if (window.FIBBERS) window.FIBBERS.nav.stack = [];
    return renderCard(BACK);
  },
};

/** A static `label` override — ignores the nav stack and always reads "Back to overview". */
export const StaticLabel = story({
  type: "custom:fibbers-back",
  fallback: "/dashboard-home/home",
  label: "Back to overview",
});

/** Custom leading icon instead of the default left-arrow. */
export const CustomIcon = story({
  type: "custom:fibbers-back",
  fallback: "/dashboard-home/home",
  label: "Back to Home",
  icon: "solar:home-2-bold-duotone",
});

/** No labels map and empty stack: the bare, unnamed "Back" button. */
export const Bare = {
  ...story({ type: "custom:fibbers-back", fallback: "/lovelace/0" }),
  render: () => {
    if (window.FIBBERS) window.FIBBERS.nav.stack = [];
    return renderCard({ type: "custom:fibbers-back", fallback: "/lovelace/0" });
  },
};
