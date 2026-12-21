import { expect, waitFor } from "storybook/test";

import { householdHass, READ_LATER, socketHass } from "../../src/household.js";
import { deepText, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Change Category Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The change-category dialog: one payment's category (`set_category`), optionally for every payment at that shop as well (`bank_add_rule`), or a shop's category from fibbers-questions. Admin only. Opened from the payments dialog it goes back there. Invented household.",
      },
    },
  },
};

const PAYMENT = {
  type: "custom:fibbers-finance-change-category",
  shop: "Market Stall",
  transaction_id: "2031-02-overig-1",
  date: "2031-02-12",
  account: "Sam",
  amount: -12.85,
  category: "overig",
};

/** A payment: pick Groceries, save. */
export const Payment = story(PAYMENT, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "Market Stall",
      "12 Feb · Sam",
      "−€12.85",
      "Groceries",
      "Use this for every payment at Market Stall",
    )(ctx);
    await press(ctx.canvasElement, "Groceries");
    await press(ctx.canvasElement, "Save");
    await waitFor(() =>
      expect(deepText(document.body)).toContain("Category saved"),
    );
  },
});

/** A shop, from fibbers-questions: the rule is the answer. */
export const Shop = story(
  { type: "custom:fibbers-finance-change-category", shop: "Webshop 24" },
  {
    hass: householdHass(),
    play: shows("Webshop 24", "Every payment at Webshop 24 gets this category"),
  },
);

/** Someone who is not an admin can't change categories. */
export const NotAdmin = story(PAYMENT, {
  hass: { ...householdHass(), user: { name: "Robin", is_admin: false } },
  play: shows("Only a Home Assistant admin can see this."),
});

/** Loading the categories. */
export const Loading = story(
  { ...PAYMENT, shop: "Corner Kiosk" },
  {
    hass: socketHass(() => new Promise(() => {}), READ_LATER),
    play: shows("Loading…"),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(PAYMENT, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
