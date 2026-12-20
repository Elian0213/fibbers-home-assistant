import { story } from "../src/story.js";
import { HASS_FINANCE_BRIDGE } from "../src/hass.js";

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

const ACCOUNTS = {
  type: "custom:fibbers-collapse",
  title: "Accounts",
  icon: "solar:card-bold-duotone",
  summary_entity: "sensor.example_joint_account",
  cards: [
    {
      type: "custom:fibbers-stat",
      entity: "sensor.example_joint_account",
      icon: "solar:wallet-money-bold-duotone",
    },
    {
      type: "custom:fibbers-stat",
      entity: "sensor.example_person_a_account",
      icon: "solar:user-bold-duotone",
    },
    {
      type: "custom:fibbers-stat",
      entity: "sensor.example_person_b_account",
      icon: "solar:user-bold-duotone",
    },
  ],
};

const bridge = (config) => story(config, { hass: HASS_FINANCE_BRIDGE });

/** Closed: the title, an entity's state as the summary, and the chevron. */
export const Closed = bridge({ ...ACCOUNTS, id: "story-accounts-closed" });

/** Open (`open: true` until the reader toggles it): the cards underneath. */
export const Open = bridge({
  ...ACCOUNTS,
  id: "story-accounts-open",
  open: true,
});

/** A static summary and a self-filling list of the fixed costs. */
export const FixedCosts = bridge({
  type: "custom:fibbers-collapse",
  id: "story-fixed-costs",
  title: "Fixed costs",
  icon: "solar:document-text-bold-duotone",
  summary: "3 a month",
  open: true,
  cards: [
    {
      type: "custom:fibbers-entities",
      filters: [{ entity_id: "^sensor\\.example_fixed_" }],
    },
  ],
});
