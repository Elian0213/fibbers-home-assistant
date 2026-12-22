import { expect, waitFor } from "storybook/test";

import { householdHass } from "../../src/household.js";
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
  title: "Cards/Finance/Spend",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Calculate a spend: the window behind the button of fibbers-today. Fill in what something costs; fibbers-bridge's `bank_preview` says what buying it today does to the rest of the pay period. Nothing is saved. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const SPEND = { type: "custom:fibbers-finance-spend" };

const field = (root) => deepAll(root, "input")[0];

/** Type an amount, as a reader does. */
const type = async (root, text) => {
  await waitFor(() => expect(field(root)).toBeTruthy());
  field(root).value = text;
  field(root).dispatchEvent(new Event("input", { bubbles: true }));
};

/** A play function: type `text`, then check with `then`. */
const typed = (text, then) => async (ctx) => {
  await type(ctx.canvasElement, text);
  await then(ctx);
};

/** The bridge's answer to `spend`, changed by `change`. */
const answering = (change) => {
  const { connection } = householdHass();
  return householdHass(
    {},
    {
      send: async (q) => {
        const answer = await connection.sendMessagePromise(q);
        return q.type.endsWith("bank_preview") ? change(answer) : answer;
      },
    },
  );
};

/** Opens empty: only the question. */
export const Empty = story(SPEND, {
  hass: householdHass(),
  play: async (ctx) => {
    await shows("What does it cost?")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Per day");
  },
});

/** More than today's budget: the days from tomorrow get less. */
export const Filled = story(SPEND, {
  hass: householdHass(),
  play: typed(
    "180",
    shows(
      "You can buy it. Then €34 a day until 21 Mar.",
      "That is 5 days of your budget",
      "Full bar: usual €90",
      "Now €42.05",
      "After €33.94",
      "Left today Now €42.05 €0.00",
      "Fixed costs €1,098.99 until 20 Mar Covered",
      "Savings €350.00 on 7 Mar No change",
    ),
  ),
});

/** Within today's budget nothing changes after today. */
export const FitsToday = story(SPEND, {
  hass: householdHass(),
  play: typed("20", async (ctx) => {
    await shows("Fits in today's budget.", "After €42.05")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("of your budget");
  }),
});

/** Too much: what is at risk, and what helps. */
export const TooMuch = story(SPEND, {
  hass: householdHass(),
  play: typed(
    "850",
    shows(
      "€93.10 too much until payday, 21 Mar.",
      "At risk",
      "Wait until payday, Fri 21 Mar.",
      "Take €93.10 from savings. Later paydays: €613.30 each, not €600.00.",
    ),
  ),
});

/** Not enough in savings: that option is left out. */
export const TooMuchForSavings = story(SPEND, {
  hass: answering((a) => ({
    ...a,
    after: { ...a.after, from_savings: null },
  })),
  play: typed("9000", async (ctx) => {
    await shows("What you can do")(ctx);
    await expect(deepAll(ctx.canvasElement, "li")).toHaveLength(1);
  }),
});

const part = (start, end, days, perDay) => ({
  start,
  end,
  days,
  per_day: perDay,
});

/** Income to come: one bar for each part of the period. */
export const TwoParts = story(SPEND, {
  hass: answering((a) => ({
    ...a,
    after: {
      ...a.after,
      per_day: 12.25,
      parts: [
        part("2031-03-04", "2031-03-06", 3, 12.25),
        part("2031-03-07", "2031-03-20", 14, 38.58),
      ],
    },
  })),
  play: typed(
    "180",
    shows(
      "Then €12 a day until 7 Mar.",
      "4 Mar to 6 Mar, 3 days €12.25",
      "7 Mar to 20 Mar, 14 days €38.58",
    ),
  ),
});

/** Parts with the same amount a day are one bar. */
export const EqualParts = story(SPEND, {
  hass: answering((a) => ({
    ...a,
    after: {
      ...a.after,
      per_day: 33.94,
      parts: [
        part("2031-03-04", "2031-03-06", 3, 33.94),
        part("2031-03-07", "2031-03-20", 14, 33.94),
      ],
    },
  })),
  play: typed("180", async (ctx) => {
    await shows("Then €34 a day until 21 Mar.", "After €33.94")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("4 Mar to");
  }),
});

/** The last day before payday, without a savings goal or a usual day. */
export const LastDay = story(SPEND, {
  hass: answering((a) => ({
    ...a,
    usual_per_day: null,
    after: { ...a.after, parts: [], to_save: 0, save_on: null },
  })),
  play: typed("20", async (ctx) => {
    await shows("Fits in today's budget.", "Covered")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("Per day from tomorrow");
    await expect(text).not.toContain("Savings");
  }),
});

/** Typed in Dutch, with cents; the buttons step by ten. */
export const Typing = {
  ...story(SPEND, {
    hass: householdHass(),
    play: async ({ canvasElement }) => {
      await type(canvasElement, "1.234,50");
      field(canvasElement).dispatchEvent(new FocusEvent("blur"));
      const text = () => field(canvasElement).value.replace(/\s/g, " ");
      await waitFor(() => expect(text()).toBe("€ 1.234,50"));
      const [less, more] = deepAll(canvasElement, "button");
      more.click();
      await waitFor(() => expect(text()).toBe("€ 1.244,50"));
      await type(canvasElement, "5");
      less.click();
      await waitFor(() => expect(text()).toBe(""));
    },
  }),
  globals: { language: "nl" },
};

/** The bridge can't answer: why, and a retry button. */
export const Error = story(SPEND, {
  hass: householdHass(
    {},
    {
      send: async () => {
        // eslint-disable-next-line no-throw-literal -- Home Assistant rejects with a plain object
        throw { code: "unknown_error", message: "The bank is away" };
      },
    },
  ),
  play: typed("20", shows("The bank is away", "Try again")),
});

/** A large amount at 320 px, in Dutch. */
export const Narrow = {
  ...story(SPEND, {
    hass: householdHass(),
    width: 320,
    play: typed("13.102,57", fits("−€ 12.345,67", "Wat je kunt doen")),
  }),
  globals: { language: "nl" },
};

/** Opened from its card, the field has the focus. */
export const OpensInFocus = story(
  { type: "custom:fibbers-today" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await press(ctx.canvasElement, "Calculate a spend");
      await waitFor(() => {
        const input = field(document.body);
        expect(input).toBeTruthy();
        expect(input.getRootNode().activeElement).toBe(input);
      });
    },
  },
);
