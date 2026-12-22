import { expect } from "storybook/test";

import {
  answering,
  householdHass,
  never,
  ONE_OFF_QUESTION as ONE_OFF,
  QUESTIONS as OPEN,
  refused,
  SALARY_QUESTION as SALARY,
  sync,
} from "../../src/household.js";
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
  title: "Cards/Finance/Questions",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What Fibbers Bridge doesn't know yet, at most `count` at a time (3): whether money that came in is a salary, an account is your own, a large payment is a one-off, and which category a shop has. The amount opens the payments behind it. Admin only. Invented household.",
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

const asks =
  (...questions) =>
  () => ({ questions });

const KIOSK = OPEN.find((q) => q.name === "Corner Kiosk");

/** A bridge that asks about accounts and leaves the shops to the card. */
const olderBridge = (minutes, changes = {}) => {
  const hass = bridge(minutes, changes);
  delete hass.services.fibbers_bridge.bank_questions;
  return hass;
};

/** Filled: an account first, then two shops. */
export const Filled = story(QUESTIONS, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows(
      "Quick questions",
      "“Rainy Fund”: is this your own account? €240 Yes No",
      "What is “Corner Kiosk”? €38 Pick a category",
      "Market Stall",
    )(ctx);
    // A page that leads here moves the focus to the heading.
    const [heading] = deepAll(ctx.canvasElement, "h2");
    heading.focus();
    await expect(heading.getRootNode().activeElement).toBe(heading);
  },
});

/** All four kinds, in the bridge's order. */
export const EveryKind = story(
  { ...QUESTIONS, count: 5 },
  {
    hass: bridge(9, { questions: asks(SALARY, OPEN[0], ONE_OFF, KIOSK) }),
    play: async (ctx) => {
      await shows(
        "Is this Robin's salary? €1,960 Yes No",
        "“Rainy Fund”: is this your own account? €240 Yes No",
        "“Sofa Shop”: is this a one-off? €500 Yes No",
        "What is “Corner Kiosk”? €38 Pick a category",
      )(ctx);
      await press(ctx.canvasElement, "€1,960");
      await shows(
        "Northwind Ltd €1,960.00 in 1 payment",
        "Income, Joint +€1,960.00",
      )({ canvasElement: document.body });
    },
  },
);

/** The same in Dutch, at 320 px. */
export const EveryKindDutch = {
  ...story(
    { ...QUESTIONS, count: 5 },
    {
      hass: bridge(9, { questions: asks(SALARY, OPEN[0], ONE_OFF, KIOSK) }),
      width: 320,
      play: fits(
        "Is dit het salaris van Robin?",
        "“Rainy Fund”: is dit je eigen rekening?",
        "“Sofa Shop”: is dit eenmalig?",
      ),
    },
  ),
  globals: { language: "nl" },
};

/** A kind only a newer card knows is left out. */
export const UnknownKind = story(QUESTIONS, {
  hass: bridge(10, {
    questions: asks({ ...KIOSK, id: "new", kind: "riddle" }, ONE_OFF),
  }),
  play: async (ctx) => {
    await shows("Sofa Shop")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Corner Kiosk");
  },
});

let open = [ONE_OFF, ...OPEN];
const answers = [];

/** Yes or No answers the question; the next one takes its place. */
export const Answered = story(QUESTIONS, {
  hass: bridge(1, {
    questions: () => ({ questions: open }),
    answer_question: (answer) => {
      answers.push(answer);
      open = OPEN;
      return answer;
    },
  }),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Yes");
    await shows("Rainy Fund", "Corner Kiosk", "Market Stall")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Sofa Shop");
    await expect(answers).toEqual([{ question: "one-off", yes: true }]);
  },
});

/** The answer didn't get through. */
export const AnswerFails = story(QUESTIONS, {
  hass: bridge(2, {
    answer_question: () => {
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
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "€38");
    await shows(
      "€38.40 in 4 payments",
      "Corner Kiosk Other, Joint −€9.60",
    )({ canvasElement: document.body });
  },
});

/** One payment reads as one. */
export const OnePayment = story(
  { ...QUESTIONS, count: 1 },
  {
    hass: bridge(4, {
      questions: asks({ ...KIOSK, total: 5, count: 1 }),
    }),
    play: async (ctx) => {
      await press(ctx.canvasElement, "Pick a category");
      await shows("What is Corner Kiosk? €5.00 in 1 payment")({
        canvasElement: document.body,
      });
    },
  },
);

/** An older bridge: its accounts first, then the shops of the card's own. */
export const OlderBridge = story(QUESTIONS, {
  hass: olderBridge(11),
  play: async (ctx) => {
    await shows(
      "“Rainy Fund”: is this your own account?",
      "Corner Kiosk",
      "Market Stall",
    )(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Webshop 24");
  },
});

let accounts = [{ id: "q1", name: "Rainy Fund", total: 240, count: 4 }];
const olderAnswered = olderBridge(12, {
  account_questions: () => ({ questions: accounts }),
  answer_account_question: (answer) => {
    accounts = [];
    return answer;
  },
});

/** Its accounts are answered as before; the next shop takes the place. */
export const OlderBridgeAnswered = story(QUESTIONS, {
  hass: olderAnswered,
  play: async (ctx) => {
    await press(ctx.canvasElement, "No");
    await shows("Corner Kiosk", "Webshop 24")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Rainy Fund");
  },
});

const shopsOnly = olderBridge(13);
delete shopsOnly.services.fibbers_bridge.bank_account_questions;

/** Before that, a bridge only knew the shops. */
export const OldestBridge = story(QUESTIONS, {
  hass: shopsOnly,
  play: async (ctx) => {
    await shows("Corner Kiosk", "Market Stall", "Webshop 24")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Rainy Fund");
  },
});

/** Long names and a large amount, at 320 px. */
export const Narrow = story(QUESTIONS, {
  hass: bridge(5, {
    questions: asks(
      {
        id: "q1",
        kind: "own_account",
        name: "The savings for the house and the garden",
        total: 12345.67,
        count: 100,
      },
      {
        ...ONE_OFF,
        name: "The Furniture Shop at the End of the Street",
        total: 12345.67,
      },
    ),
  }),
  width: 320,
  play: fits("the house and the garden", "€12,346", "Furniture Shop"),
});

/** Every payment has a category. */
export const Empty = story(QUESTIONS, {
  hass: bridge(6, { questions: asks() }),
  play: shows("Nothing to ask"),
});

/** Someone who is not an admin. */
export const NotAdmin = story(QUESTIONS, {
  hass: bridge(7, { questions: refused }),
  play: shows("Only a Home Assistant admin can see this."),
});

/** Loading. */
export const Loading = story(QUESTIONS, {
  hass: bridge(8, { questions: never }),
  play: shows("Loading…"),
});

/** Error: without Fibbers Bridge. */
export const Error = story(QUESTIONS, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
