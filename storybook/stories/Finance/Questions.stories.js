import { householdHass, READ_LATER, socketHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Questions",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What does the system not know yet? The shops whose payments of the last three months have no category, most money first, each with a button that opens the change-category dialog. From `bank_query`, admin only. Invented household.",
      },
    },
  },
};

const QUESTIONS = { type: "custom:fibbers-questions" };

/** Filled: three shops without a category. */
export const Filled = story(QUESTIONS, {
  hass: householdHass(),
  play: shows(
    "What does the system not know yet?",
    "What is “Corner Kiosk”?",
    "payments, no category yet.",
    "Market Stall",
    "Webshop 24",
    "Pick a category",
  ),
});

/** One payment reads as one. */
export const OnePayment = story(
  { ...QUESTIONS, count: 1 },
  {
    hass: socketHass(() =>
      Promise.resolve({
        range: {},
        total: 5,
        count: 1,
        rows: [{ key: { shop: "Corner Kiosk" }, total: 5, count: 1 }],
      }),
    ),
    play: shows("€5 in 1 payment, no category yet."),
  },
);

/** Every payment has a category. */
export const Empty = story(
  { ...QUESTIONS, count: 2 },
  {
    hass: socketHass(() =>
      Promise.resolve({ range: {}, total: 0, count: 0, rows: [] }),
    ),
    play: shows("Nothing to ask"),
  },
);

/** Someone who is not an admin. */
export const NotAdmin = story(
  { ...QUESTIONS, count: 4 },
  {
    hass: socketHass(() =>
      // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
      Promise.reject({ code: "unauthorized", message: "Unauthorized" }),
    ),
    play: shows("Only a Home Assistant admin can see this."),
  },
);

/** Loading. */
export const Loading = story(
  { ...QUESTIONS, count: 5 },
  {
    hass: socketHass(() => new Promise(() => {}), READ_LATER),
    play: shows("Loading…"),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(QUESTIONS, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
