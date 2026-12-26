import { expect, waitFor } from "storybook/test";

import { habits, householdHass } from "../../src/household.js";
import { deepAll, deepText } from "../../src/shows.js";
import { previewLanguage, renderCard } from "../../src/story.js";

export default {
  title: "Cards/Finance/Savings Circle/On pace",
  tags: ["autodocs"],
  parameters: {
    frameWidth: "1594px",
    docs: {
      description: {
        component:
          "The part of the savings circle that asks whether we are on pace: when the plan reaches the goal, when our habits do, and what was saved in each pay period. In a card of 320, 360, 1,030 and 1,564 px. Needs Fibbers Bridge 0.17. Invented household.",
      },
    },
  },
};

const ID = "sensor.household_savings";
const { attributes: ATTRS } = householdHass().states[ID];
const WIDTHS = [320, 360, 1030, 1564];

const withHabits = (found, attributes = {}, balance = 7450) =>
  householdHass({
    [ID]: [
      String(balance),
      {
        ...ATTRS,
        ...attributes,
        outlook: { ...ATTRS.outlook, habits: found },
      },
    ],
  });

const cards = (canvas) => [
  ...canvas.querySelectorAll("fibbers-savings-circle"),
];
const part = (card) => deepAll(card, "[data-pace]")[0];
const words = (node) => deepText(node).replace(/\s+/g, " ");

const textBox = (el) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
};

/** No text covers another one or leaves the card. */
function textsAreClear(card) {
  const edge = card.getBoundingClientRect();
  const texts = deepAll(part(card), "[data-text]");
  const boxes = texts.map(textBox);
  boxes.forEach((a, i) => {
    expect(a.left).toBeGreaterThan(edge.left);
    expect(a.right).toBeLessThan(edge.right);
    boxes.slice(i + 1).forEach((b, j) => {
      const covers =
        a.left < b.right - 0.5 &&
        b.left < a.right - 0.5 &&
        a.top + 2 < b.bottom &&
        b.top + 2 < a.bottom;
      expect(
        covers,
        `"${texts[i].textContent.trim()}" over "${texts[i + 1 + j].textContent.trim()}" at ${edge.width} px`,
      ).toBe(false);
    });
  });
}

/** Below the list, below both columns, or a column of its own. */
function isInPlace(card, width) {
  const [list, block] = [deepAll(card, "ol")[0], part(card)].map((el) =>
    el.getBoundingClientRect(),
  );
  if (width < 1280) expect(block.top).toBeGreaterThan(list.bottom);
  else expect(block.left).toBeGreaterThan(list.right);
  const [dates, bars] = ["dl", "[data-bars]"].map((s) =>
    deepAll(card, s)[0].getBoundingClientRect(),
  );
  if (width >= 900 && width < 1280)
    expect(bars.left).toBeGreaterThan(dates.right);
  else expect(bars.top).toBeGreaterThan(dates.bottom);
}

const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Any CSS colour as the browser paints it. */
const painted = (color) => {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255);
};

function barsStandOut(card) {
  const surface = getComputedStyle(card.shadowRoot.firstElementChild);
  const ground = luminance(painted(surface.backgroundColor));
  deepAll(part(card), "[data-bar]").forEach((bar) => {
    const { backgroundColor, backgroundImage } = getComputedStyle(bar);
    // Of a striped bar the lighter stripe has to stand out, the first colour.
    const [stripe] = backgroundImage.match(/(rgb|color)\([^)]*\)/) ?? [];
    const own = luminance(painted(stripe ?? backgroundColor));
    const contrast =
      (Math.max(own, ground) + 0.05) / (Math.min(own, ground) + 0.05);
    expect(contrast).toBeGreaterThanOrEqual(3);
  });
}

/** The card at every width; `texts` are looked for in English only. */
const onPace = (hass, texts, not = []) => ({
  render: () => {
    const column = document.createElement("div");
    column.style.cssText = "display:grid;gap:24px;justify-items:start";
    WIDTHS.forEach((width) => {
      const box = document.createElement("div");
      box.style.width = `${width}px`;
      box.append(renderCard({ type: "custom:fibbers-savings-circle" }, hass));
      column.append(box);
    });
    return column;
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      cards(canvasElement).forEach((card) => expect(part(card)).toBeTruthy()),
    );
    await document.fonts.ready;
    cards(canvasElement).forEach((card, i) => {
      textsAreClear(card);
      isInPlace(card, WIDTHS[i]);
      barsStandOut(card);
      if (previewLanguage() !== "en") return;
      const text = words(part(card));
      texts.forEach((s) => expect(text).toContain(s));
      not.forEach((s) => expect(text).not.toContain(s));
    });
  },
});

/** The card without the part, at every width. */
const without = (hass) => ({
  ...onPace(hass, []),
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      cards(canvasElement).forEach((card) =>
        expect(deepAll(card, "h2")).toHaveLength(1),
      ),
    );
    cards(canvasElement).forEach((card, i) => {
      expect(part(card)).toBeUndefined();
      if (WIDTHS[i] < 900) return;
      // Two columns, as before: the list reaches the end of the card.
      const [list] = deepAll(card, "ol");
      if (list)
        expect(list.getBoundingClientRect().right).toBeCloseTo(
          card.getBoundingClientRect().right - 25,
          0,
        );
    });
  },
});

/** Filled: one of the nine pay periods made it, and in one more was taken out than put in. */
export const Filled = onPace(householdHass(), [
  "Are we on pace?",
  "Our plan 19 Sep 2031",
  "Our current habits 21 Jun 2032",
  "The plan needs €600 a month . We made that in 1 of 9 months . Our average is €288 .",
  "June, €300 saved",
  "July, €200 taken out",
  "February, €1,000 saved so far",
  "what the plan needs, €600",
]);

/** The habits reach the goal before the plan does: green, and no years. */
export const Ahead = onPace(
  withHabits(
    habits([700, 800, 900, 650, 1000, 900, 800, 1000, 1000], {
      average: 843.75,
      reachedOn: "2031-08-21",
      made: 9,
      of: 9,
    }),
  ),
  ["Our plan 19 Sep", "Our current habits 21 Aug", "9 of 9 months"],
  ["2031"],
);

/** More taken out than put in: there is no date. */
export const Never = onPace(
  withHabits(
    habits([100, -400, 0, 200, -300, 100, 0, 50, 0], {
      average: -31.25,
      reachedOn: null,
      made: 0,
      of: 8,
    }),
  ),
  [
    "Our plan 19 Sep",
    "Our current habits Not in sight",
    "We haven't made that yet. Our average is −€31 .",
    "August, €0 saved",
  ],
  ["2031", "0 of 8"],
);

/** The running pay period isn't there yet: striped, and not counted. */
export const RunningNotThereYet = onPace(
  withHabits(
    habits([300, -200, 300, 400, 300, 500, 450, 250, 100], {
      average: 287.5,
      reachedOn: "2032-06-21",
      made: 0,
      of: 8,
    }),
  ),
  ["We haven't made that yet.", "February, €100 saved so far"],
);

/** Two pay periods and the running one: the least there is something to say about. */
export const TwoPeriods = onPace(
  withHabits(
    habits([400, 500, 0], {
      average: 450,
      reachedOn: "2032-01-21",
      made: 0,
      of: 2,
    }),
  ),
  ["Our current habits 21 Jan 2032", "February, €0 saved so far"],
);

/** Large amounts beside each other: shortened, so none covers another. */
export const LargeAmounts = onPace(
  withHabits(
    habits([12345, -12345, -1234, 9999, 11111, 12500, -9999, 10000, 123456], {
      average: 4047,
      reachedOn: "2031-04-21",
      made: 6,
      of: 9,
    }),
  ),
  ["June, €12,345 saved", "12k", "−1.2k", "9,999", "123k"],
);

/** One pay period known: not enough, so nothing about the pace. */
export const OnePeriod = without(withHabits(null));

/** The last pay period before the goal date: no payday left to compare with. */
export const LastPeriod = without(
  withHabits(ATTRS.outlook.habits, { needed_per_payday: 0 }),
);

/** The goal is reached. */
export const Reached = without(withHabits(null, { plan: [] }, 12000));

/** A bridge that doesn't have it yet: the card as it was. */
export const OlderBridge = without(withHabits(undefined));
