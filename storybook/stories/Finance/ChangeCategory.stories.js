import { expect, waitFor } from "storybook/test";

import { householdHass, sync } from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Change Category Dialog",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The change-category dialog: one payment's category (`set_category`), and unless unticked every other payment at that shop as well (`bank_add_rule`), or a shop's category from fibbers-questions. Admin only. Opened from the payments dialog it goes back there. Invented household.",
      },
    },
  },
};

const PAYMENT = {
  type: "custom:fibbers-finance-change-category",
  shop: "Noodle Bar",
  transaction_id: "2031-02-27-5",
  category: "eating_out",
};

const LONG = "The Very Long Named Restaurant of the Northern Harbour";

const saveButton = (canvas) =>
  deepAll(canvas, "button").find((b) => deepText(b).trim() === "Save");

/** A payment: pick Groceries, save. */
export const Payment = story(PAYMENT, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "Pick a category",
      "Also for every other payment to Noodle Bar",
    )(ctx);
    await press(ctx.canvasElement, "Groceries");
    await press(ctx.canvasElement, "Save");
    await waitFor(() =>
      expect(deepText(document.body)).toContain("Category saved"),
    );
  },
});

/** Only this payment, and its own category: nothing to save. */
export const Unchanged = story(PAYMENT, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Also for every other payment");
    await waitFor(() => expect(saveButton(canvasElement).disabled).toBe(true));
    await press(canvasElement, "Hobbies");
    await waitFor(() => expect(saveButton(canvasElement).disabled).toBe(false));
  },
});

/** A shop, from fibbers-questions: nothing is picked yet. */
export const Shop = story(
  { type: PAYMENT.type, shop: "Corner Kiosk" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Every payment at Corner Kiosk gets this category")(ctx);
      expect(saveButton(ctx.canvasElement).disabled).toBe(true);
    },
  },
);

/** A long name, on the narrowest phone. */
export const Narrow = story(
  { ...PAYMENT, shop: LONG },
  { hass: householdHass(), width: 320, play: fits(LONG) },
);

/** Someone who is not an admin can't change categories. */
export const NotAdmin = story(PAYMENT, {
  hass: { ...householdHass(), user: { name: "Robin", is_admin: false } },
  play: shows("Only a Home Assistant admin can see this."),
});

/** The bridge refuses the change: the window stays, with the reason. */
export const NotSaved = story(PAYMENT, {
  hass: {
    ...householdHass(),
    callService: async () => {
      throw new globalThis.Error("The bank store is read-only");
    },
  },
  play: async (ctx) => {
    await press(ctx.canvasElement, "Save");
    await shows("The bank store is read-only")(ctx);
  },
});

/** Loading the categories: a bank sync later, so not from the cache. */
export const Loading = story(PAYMENT, {
  hass: householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 3, 1) },
    { send: () => new Promise(() => {}) },
  ),
  play: shows("Loading…"),
});

/** Error: without Fibbers Bridge. */
export const Error = story(PAYMENT, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
