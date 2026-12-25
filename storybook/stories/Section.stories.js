import { story } from "../src/story.js";

export default {
  title: "Cards/Shell & Navigation/Section",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component: "The title of a section.",
      },
    },
  },
};

/** The title of a section, a real heading. */
export const Default = story({
  type: "custom:fibbers-section",
  label: "Kamers",
});

/** A longer title. */
export const LongLabel = story({
  type: "custom:fibbers-section",
  label: "Verlichting & sferen",
});
