import { a11yTodo, story } from "../src/story.js";

export default {
  title: "Cards/Shell & Navigation/Collapse",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A titled card with a summary that opens to show other cards. The cards are built on the first open; the open state is remembered on this device.",
      },
    },
  },
};

const BASE = {
  type: "custom:fibbers-collapse",
  title: "Living room",
  icon: "solar:lightbulb-bold-duotone",
  cards: [
    { type: "custom:fibbers-light-row", entity: "light.tv_led_strip" },
    { type: "custom:fibbers-light-row", entity: "light.kitchen" },
    { type: "custom:fibbers-light-row", entity: "light.hue_go_1" },
  ],
};
const LIGHTS = { ...BASE, summary_entity: "light.kitchen" };

/** Closed: the title, an entity's state as the summary, and the chevron. */
export const Closed = story({ ...LIGHTS, id: "story-lights-closed" });

/** Open (`open: true` until the reader toggles it): the cards underneath. */
export const Open = story({ ...LIGHTS, id: "story-lights-open", open: true });

/** A static summary instead of an entity's state. */
export const StaticSummary = story({
  ...BASE,
  id: "story-lights-static",
  summary: "3 lights",
  open: true,
});

a11yTodo(Open, StaticSummary);
