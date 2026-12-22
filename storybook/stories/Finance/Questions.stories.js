import { expect } from "storybook/test";

import {
  answering,
  householdHass,
  never,
  refused,
  sync,
} from "../../src/household.js";
import { closeDialog, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Questions",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What Fibbers Bridge doesn't know yet, at most `count` at a time (3): whether an account that looks like savings is your own, then the category of the shops that have none, most money first. The amount opens the payments behind it. Admin only. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const QUESTIONS = { type: "custom:fibbers-questions" };

// The answers are shared by command: a story with its own needs a bank that
// synced at another moment.
const bridge = (minutes, changes) =>
  householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, minutes) },
    { send: answering(changes) },
  );

const noAccounts = () => ({ questions: [] });
const shops =
  (...rows) =>
  () => ({
    range: { start: "2030-12-03", end: "2031-03-03" },
    total: 0,
    count: 0,
    rows,
  });

/** Filled: an account first, then two shops. */
export const Filled = story(QUESTIONS, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "Quick questions",
      "Is “Rainy Fund” yours? €240 Yes No",
      "What is “Corner Kiosk”? €38 Pick a category",
      "Market Stall",
    )(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Webshop 24");
  },
});

const answered = (() => {
  let open = [{ id: "q1", name: "Rainy Fund", total: 240, count: 4 }];
  return bridge(1, {
    account_questions: () => ({ questions: open }),
    answer_account_question: (answer) => {
      open = [];
      return answer;
    },
  });
})();

/** Yes or No answers the question; the next shop takes its place. */
export const Answered = story(QUESTIONS, {
  hass: answered,
  play: async (ctx) => {
    await press(ctx.canvasElement, "No");
    await shows("Corner Kiosk", "Webshop 24")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Rainy Fund");
  },
});

/** The answer didn't get through. */
export const AnswerFails = story(QUESTIONS, {
  hass: bridge(2, {
    answer_account_question: () => {
      throw new globalThis.Error("The bridge is restarting");
    },
  }),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Yes");
    await shows("The bridge is restarting", "Rainy Fund")(ctx);
  },
});

/** The amount opens the payments behind an account. */
export const OpensPayments = story(QUESTIONS, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "€240");
    await shows(
      "Rainy Fund €240.00 in 4 payments",
      "Transfer, Joint −€60.00",
    )({ canvasElement: document.body });
  },
});

/** The amount of a shop opens its payments. */
export const OpensShop = story(QUESTIONS, {
  hass: bridge(3, {
    bank_transactions: ({ search }, { transactions: [first] }) => ({
      transactions: ["Corner Kiosk", "Market Stall"]
        .filter((shop) => shop.includes(search ?? ""))
        .map((title, i) => ({
          ...first,
          id: `shop-${i}`,
          title,
          counterparty: title,
          amount: -9.6,
          category: "overig",
          category_label: "Other",
          kind: "expense",
        })),
      has_more: false,
    }),
  }),
  play: async (ctx) => {
    await press(ctx.canvasElement, "€38");
    const body = { canvasElement: document.body };
    await shows("€38.40 in 4 payments", "Corner Kiosk Other")(body);
    await expect(
      deepText(document.querySelector("#fibbers-sheet")),
    ).not.toContain("Market Stall");
  },
});

/** One payment reads as one. */
export const OnePayment = story(
  { ...QUESTIONS, count: 1 },
  {
    hass: bridge(4, {
      account_questions: noAccounts,
      bank_query: shops({
        key: { shop: "Corner Kiosk" },
        total: 5,
        count: 1,
      }),
    }),
    play: async (ctx) => {
      await press(ctx.canvasElement, "Pick a category");
      await shows("What is Corner Kiosk? €5.00 in 1 payment")({
        canvasElement: document.body,
      });
    },
  },
);

const olderBridge = householdHass();
delete olderBridge.services.fibbers_bridge.bank_account_questions;

/** An older bridge only asks about shops. */
export const OlderBridge = story(QUESTIONS, {
  hass: olderBridge,
  play: async (ctx) => {
    await shows("Corner Kiosk", "Market Stall", "Webshop 24")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Rainy Fund");
  },
});

/** Long names and a large amount, at 320 px. */
export const Narrow = story(QUESTIONS, {
  hass: bridge(5, {
    account_questions: () => ({
      questions: [
        {
          id: "q1",
          name: "The savings for the house and the garden",
          total: 12345.67,
          count: 100,
        },
      ],
    }),
    bank_query: shops({
      key: { shop: "The Furniture Shop at the End of the Street" },
      total: 12345.67,
      count: 1,
    }),
  }),
  width: 320,
  play: fits("the house and the garden", "€12,346", "Furniture Shop"),
});

/** Every payment has a category. */
export const Empty = story(QUESTIONS, {
  hass: bridge(6, { account_questions: noAccounts, bank_query: shops() }),
  play: shows("Nothing to ask"),
});

/** Someone who is not an admin. */
export const NotAdmin = story(QUESTIONS, {
  hass: bridge(7, { account_questions: refused, bank_query: refused }),
  play: shows("Only a Home Assistant admin can see this."),
});

/** Loading. */
export const Loading = story(QUESTIONS, {
  hass: bridge(8, { bank_query: never }),
  play: shows("Loading…"),
});

/** Error: without Fibbers Bridge. */
export const Error = story(QUESTIONS, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
