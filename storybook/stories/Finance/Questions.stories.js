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
import { KIOSK as IN_LIST, pastHass } from "../../src/past-household.js";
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
          "What Fibbers Bridge doesn't know yet, `count` at a time (1): whether money that came in is a salary, an account is your own, a large payment is a one-off, and which category a shop has. The amount opens the payments behind it. Admin only. Invented household.",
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

/** One at a time: the others wait. */
export const Filled = story(QUESTIONS, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows("Is this your own account? Rainy Fund €240 Yes No")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Corner Kiosk");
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
        "Is this Robin's salary? Northwind Ltd €1,960 Yes No",
        "Is this your own account? Rainy Fund €240 Yes No",
        "Is this a one-off? Sofa Shop €500 Yes No",
        "Which category is this? Corner Kiosk €38 Pick a category",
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
        "Is dit je eigen rekening?",
        "Is dit eenmalig?",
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
    await shows("Rainy Fund")(ctx);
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
  hass: bridge(14, { questions: asks(KIOSK) }),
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

/** Long names and a large amount, at 320 px. */
export const Narrow = story(
  { ...QUESTIONS, count: 2 },
  {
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
  },
);

/** Every payment has a category. */
export const Empty = story(QUESTIONS, {
  hass: bridge(6, { questions: asks() }),
  play: shows("Nothing to ask"),
});

// The money list has a payment of this shop.
const kiosk = { ...KIOSK, id: IN_LIST.id };
const stall = {
  id: "shop-stall",
  name: "Market Stall",
  kind: "category",
  total: 27.5,
  count: 2,
};
const besideList = (minutes, questions, more = {}) =>
  pastHass(
    undefined,
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, minutes) },
    { questions: asks(...questions), ...more },
  );
const BESIDE = { ...QUESTIONS, categories: false };

/**
 * Next to the money list: a shop with a payment in this pay period is asked
 * there, one with only older payments still here.
 */
export const BesideTheMoneyList = story(
  { ...BESIDE, count: 3 },
  {
    hass: besideList(11, [OPEN[0], kiosk, stall]),
    play: async (ctx) => {
      await shows(
        "Rainy Fund",
        "Which category is this? Market Stall",
        "Pick a category",
      )(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("Corner Kiosk");
    },
  },
);

/** Everything that is open is asked in the money list: nothing here, for now. */
export const NothingBesideTheList = story(
  { ...BESIDE, count: 2 },
  {
    hass: besideList(12, [kiosk]),
    play: async (ctx) => {
      await shows("Nothing to ask right now.")(ctx);
      expect(deepText(ctx.canvasElement)).not.toContain("every payment");
    },
  },
);

/** The payments can't be asked for: every question is here, so none is lost. */
export const BesideAListThatFails = story(
  { ...BESIDE, count: 4 },
  {
    hass: besideList(13, [kiosk], { money_flow: refused }),
    play: shows("Which category is this? Corner Kiosk"),
  },
);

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
