import { expect, waitFor } from "storybook/test";

import { answering, householdHass, sync } from "../../src/household.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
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
  beforeEach: () => closeDialog,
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

const FEBRUARY = {
  type: "custom:fibbers-finance-payments",
  start: "2031-02-01",
  end: "2031-02-28",
};

/** Open the window of the payment whose row has `text`, and read it. */
const opened = async (canvasElement, text, ...texts) => {
  await press(canvasElement, text);
  await shows(...texts)({ canvasElement: document.body });
  return deepText(deepAll(document.body, "[role=dialog]")[0]);
};

/** When it was paid; the bank booked it a day later, here in the next month. */
export const BookedLater = story(FEBRUARY, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    await opened(
      canvasElement,
      "Fresh Corner",
      "−€46.18, Fri 28 Feb, 20:24, Joint Booked Sat 1 Mar",
    );
  },
});

/** Booked the day it was paid: that day and the time. */
export const BookedSameDay = story(
  { type: "custom:fibbers-transactions" },
  {
    hass: householdHass(),
    play: async ({ canvasElement }) => {
      const text = await opened(
        canvasElement,
        "Noodle Bar",
        "−€31.20, Sun 2 Mar, 21:01, Sam",
      );
      await expect(text).not.toContain("Booked");
    },
  },
);

/** A direct debit has no time. */
export const DirectDebit = story(FEBRUARY, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    const text = await opened(
      canvasElement,
      "Polder Water",
      "−€31.00, Fri 28 Feb, Sam",
    );
    await expect(text).not.toContain("Booked");
  },
});

/** Bridge 0.9.1 knows only the booking date: a day, and no time beside it. */
export const OlderBridge = story(FEBRUARY, {
  hass: householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 3, 2) },
    {
      send: answering({
        bank_transactions: (_, answer) => ({
          ...answer,
          transactions: answer.transactions.map(({ booked: __, ...tx }) => tx),
        }),
      }),
    },
  ),
  play: async ({ canvasElement }) => {
    const text = await opened(
      canvasElement,
      "Fresh Corner",
      "−€46.18, Fri 28 Feb, Joint",
    );
    await expect(text).not.toContain("Booked");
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

/** A category the bridge calls "Bills" isn't every bill there is. */
export const OtherBills = story(PAYMENT, {
  hass: householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, 51) },
    {
      send: answering({
        categories: (_, usual) => ({
          ...usual,
          categories: [
            ...usual.categories,
            { ...usual.categories[0], key: "bills", label: "Bills" },
          ],
        }),
      }),
    },
  ),
  play: async (ctx) => {
    await shows("Pick a category", "Other bills")(ctx);
    const labels = deepAll(ctx.canvasElement, "label").map((el) =>
      deepText(el).trim(),
    );
    await expect(labels).not.toContain("Bills");
  },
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
