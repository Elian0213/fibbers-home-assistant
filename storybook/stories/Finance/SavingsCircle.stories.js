import { expect, userEvent, waitFor } from "storybook/test";

import { householdHass } from "../../src/household.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { renderCard, story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Savings Circle",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The savings goal as a circle: what is saved, and a slice for each transfer until it is full, with the same transfers as a list. The middle opens what went in and out, the next transfer the amount to save. Needs Fibbers Bridge 0.14. Invented household.",
      },
    },
  },
};

const CIRCLE = { type: "custom:fibbers-savings-circle" };
const ID = "sensor.household_savings";
const DAY_BUDGET = "sensor.household_day_budget";
const { attributes: ATTRS } = householdHass().states[ID];
const GOAL = ATTRS.goal;

const saved = (balance, attributes = {}) =>
  householdHass({ [ID]: [String(balance), { ...ATTRS, ...attributes }] });

/** `count` equal transfers from `balance` to `end`, one a month. */
const inSlices = (count, balance = 4000, end = GOAL) => {
  const amount = (end - balance) / count;
  return saved(balance, {
    plan: Array.from({ length: count }, (_, i) => ({
      date: new Date(Date.UTC(2031, 2 + i, 21)).toISOString().slice(0, 10),
      amount,
      done: false,
      after: balance + amount * (i + 1),
    })),
  });
};

// There is a circle for every card width; one shows.
const shown = (canvas, selector) =>
  deepAll(canvas, selector).filter((el) => el.getClientRects().length);
const dates = (canvas) => shown(canvas, "[data-label]");
// The transfers, without the pay periods of "Are we on pace?".
const rows = (canvas) =>
  shown(canvas, "li").filter((li) => !li.closest("[data-pace]"));

/** The dates are inside the card and none covers another. */
async function datesAreClear(canvas, count) {
  await waitFor(() => expect(dates(canvas)).toHaveLength(count));
  const card = canvas
    .querySelector("fibbers-savings-circle")
    .getBoundingClientRect();
  const boxes = dates(canvas).map((el) => {
    const text = document.createRange();
    text.selectNodeContents(el);
    return text.getBoundingClientRect();
  });
  boxes.forEach((a, i) => {
    expect(a.left).toBeGreaterThan(card.left);
    expect(a.right).toBeLessThan(card.right);
    boxes.slice(i + 1).forEach((b) => {
      const covers =
        a.left < b.right &&
        b.left < a.right &&
        a.top + 2 < b.bottom &&
        b.top + 2 < a.bottom;
      expect(covers).toBe(false);
    });
  });
}

const slicesStory = (count, labels, width = 360) =>
  story(CIRCLE, {
    hass: inSlices(count),
    width,
    play: async ({ canvasElement }) => {
      await datesAreClear(canvasElement, labels);
      expect(rows(canvasElement)).toHaveLength(Math.min(8, count));
    },
  });

/** Filled: eight transfers, the next one light and the last one mint. */
export const Filled = story(CIRCLE, {
  hass: householdHass(),
  width: 360,
  play: async (ctx) => {
    await fits(
      "Past halfway!",
      "€7,450 of €12,000",
      "7 Mar +€350 Saved after €7,800",
      "+€600 Saved after €12,000",
    )(ctx);
    await datesAreClear(ctx.canvasElement, 8);
  },
});

/** Wide: the circle on the left, the list on the right. */
export const Wide = story(CIRCLE, {
  hass: householdHass(),
  width: 1200,
  play: async ({ canvasElement }) => {
    await datesAreClear(canvasElement, 8);
    const [svg] = shown(canvasElement, "svg");
    const [list] = deepAll(canvasElement, "ol");
    expect(svg.getBoundingClientRect().right).toBeLessThan(
      list.getBoundingClientRect().left,
    );
  },
});

const withoutPace = (hass) => {
  const [balance, { outlook, ...attributes }] = [
    hass.states[ID].state,
    hass.states[ID].attributes,
  ];
  return householdHass({
    [ID]: [
      balance,
      { ...attributes, outlook: { ...outlook, habits: undefined } },
    ],
  });
};

/** Wide, with one, five and eight transfers: the title and the list are one block beside the circle. */
export const TitleWithItsList = {
  render: () => {
    const column = document.createElement("div");
    column.style.cssText = "display:grid;gap:24px;justify-items:start";
    [1, 5, 8].forEach((count) =>
      [inSlices(count), withoutPace(inSlices(count))].forEach((hass) =>
        [1030, 1564].forEach((width) => {
          const card = renderCard(CIRCLE, hass);
          card.style.width = `${width}px`;
          column.append(card);
        }),
      ),
    );
    return column;
  },
  parameters: { frameWidth: "1594px" },
  play: async ({ canvasElement }) => {
    const cards = [...canvasElement.querySelectorAll("fibbers-savings-circle")];
    await waitFor(() =>
      cards.forEach((card) => expect(deepAll(card, "ol")[0]).toBeTruthy()),
    );
    cards.forEach((card) => {
      const [title, list, circle] = [
        deepAll(card, "h2")[0],
        deepAll(card, "ol")[0],
        shown(card, "svg")[0],
      ].map((el) => el.getBoundingClientRect());
      expect(list.top - title.bottom).toBeCloseTo(12, 0);
      const middle = (title.top + list.bottom) / 2;
      expect(Math.abs(middle - (circle.top + circle.bottom) / 2)).toBeLessThan(
        2,
      );
    });
  },
};

/** The narrowest phone. */
export const Narrow = story(CIRCLE, {
  hass: householdHass(),
  width: 320,
  play: async (ctx) => {
    await fits("Past halfway!")(ctx);
    await datesAreClear(ctx.canvasElement, 8);
  },
});

/** Narrower than any phone: the circle without its dates. */
export const Narrower = story(CIRCLE, {
  hass: householdHass(),
  width: 240,
  play: async (ctx) => {
    await shows("Past halfway!")(ctx);
    expect(dates(ctx.canvasElement)).toHaveLength(0);
    const card = ctx.canvasElement.querySelector("fibbers-savings-circle");
    const [circle] = shown(ctx.canvasElement, "svg");
    expect(circle.getBoundingClientRect().right).toBeLessThan(
      card.getBoundingClientRect().right,
    );
  },
});

/** Dutch, on the narrowest phone. */
export const Dutch = {
  ...story(CIRCLE, {
    hass: householdHass(),
    width: 320,
    play: async (ctx) => {
      await fits("Over de helft!", "€ 7.450", "van € 12.000", "7 mrt")(ctx);
      await datesAreClear(ctx.canvasElement, 8);
    },
  }),
  globals: { language: "nl" },
};

export const OneSlice = slicesStory(1, 1);
export const EightSlices = slicesStory(8, 8);
/** More than eight: only the next date and the last one. */
export const NineSlices = slicesStory(9, 2);
export const TwentyFourSlices = slicesStory(24, 2);
export const TwentyFourSlicesNarrow = slicesStory(24, 2, 320);

/** The button shows the rest, and the focus goes to the list. */
export const ShowAll = story(CIRCLE, {
  hass: inSlices(9),
  width: 360,
  play: async ({ canvasElement }) => {
    await press(canvasElement, "Show all 9");
    await waitFor(() => expect(rows(canvasElement)).toHaveLength(9));
    expect(deepText(canvasElement)).not.toContain("Show all");
    const { shadowRoot } = canvasElement.querySelector(CIRCLE.type.slice(7));
    expect(shadowRoot.activeElement?.localName).toBe("ol");
  },
});

const titled = (balance, title) =>
  story(CIRCLE, { hass: saved(balance), width: 360, play: shows(title) });

export const TitleToGo = titled(5399.99, "€6,600 to go");
export const TitleHalfway = titled(5400, "Halfway!");
export const TitleStillHalfway = titled(6599.99, "Halfway!");
export const TitlePastHalfway = titled(6600, "Past halfway!");
export const TitleAlmost = titled(10800, "Almost there!");
export const TitleStillAlmost = titled(11999.99, "Almost there!");

/** The goal is reached: a mint circle, and nothing left to move. */
export const Reached = story(CIRCLE, {
  hass: saved(12000, { plan: ATTRS.plan.slice(0, 1) }),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("We made it!", "€12,000 of €12,000")({ canvasElement });
    const fills = shown(canvasElement, "svg path").map((b) => b.style.fill);
    expect(fills).toHaveLength(40);
    expect(new Set(fills)).toEqual(new Set(["var(--color-mint)"]));
    expect(deepAll(canvasElement, "ol")).toHaveLength(0);
  },
});

/** The last transfer goes past the goal: the list has the real amount. */
export const PastTheGoal = story(CIRCLE, {
  hass: inSlices(2, 10000, 12500),
  width: 360,
  play: shows("Past halfway!", "+€1,250 Saved after €12,500"),
});

/** The middle opens the savings; Escape gives the focus back. */
export const OpensSavings = story(CIRCLE, {
  hass: householdHass(),
  width: 360,
  play: async ({ canvasElement }) => {
    const [middle] = deepAll(canvasElement, "button");
    middle.focus();
    middle.click();
    await waitFor(() =>
      expect(deepText(document.body)).toContain("Saved per month"),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(middle.getRootNode().activeElement).toBe(middle),
    );
  },
});

/** The next transfer opens the amount to save. */
export const OpensTheAmount = story(CIRCLE, {
  hass: householdHass(),
  width: 360,
  play: async ({ canvasElement }) => {
    await press(canvasElement, "7 Mar");
    await waitFor(() =>
      expect(deepText(document.body)).toContain("Move to savings"),
    );
    await closeDialog();
  },
});

/** A bridge that can't save an amount: that transfer is a plain row, the later paydays open. */
export const NothingToChoose = story(CIRCLE, {
  hass: householdHass({
    [DAY_BUDGET]: [
      "42.05",
      { ...householdHass().states[DAY_BUDGET].attributes, saving: null },
    ],
  }),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("7 Mar")({ canvasElement });
    expect(deepAll(canvasElement, "li button")).toHaveLength(7);
  },
});

/** A payday with an amount of its own says so, in orange when it's more than there is. */
export const OwnAmounts = story(CIRCLE, {
  hass: saved(7450, {
    plan: ATTRS.plan.map((m, i) => ({
      ...m,
      chosen: i === 2 || i === 3,
      short: i === 3 ? 120 : 0,
    })),
  }),
  width: 320,
  play: async (ctx) => {
    await fits("own amount")(ctx);
    const own = deepAll(ctx.canvasElement, "li span").filter(
      (el) => deepText(el).trim() === "own amount",
    );
    expect(own.map((el) => el.className.includes("text-orange"))).toEqual([
      false,
      true,
    ]);
  },
});

/** A later payday opens its own amount. */
export const OpensPayday = story(CIRCLE, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    await press(canvasElement, "21 Apr");
    await shows(
      "Move to savings On payday, 21 April 2031",
      "The plan, €600",
    )({ canvasElement: document.body });
    await closeDialog();
  },
});

/** Loading. */
export const Loading = story(CIRCLE, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: shows("Loading…"),
});

/** Empty: no goal is set. */
export const NoGoal = story(CIRCLE, {
  hass: saved(7450, { goal: null, plan: [] }),
  play: shows("No savings goal is set yet."),
});

/** Error. */
export const Error = story(CIRCLE, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});
