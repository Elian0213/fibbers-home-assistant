import { expect } from "storybook/test";
import { householdHass, never } from "../../src/household.js";
import { newYearHass, pastHass } from "../../src/past-household.js";
import { deepAll, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Period",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The pay period the Past page shows: its dates, and what came in, was spent and was saved. The arrows move every card of the same `group`; each amount opens its window. Invented household.",
      },
    },
  },
};

const PERIOD = { type: "custom:fibbers-period" };
const arrows = (el) => deepAll(el, "button[aria-label]");

/** Press the first arrow until `text` is on the card. */
const back = (times) => async (ctx) => {
  await shows("21 Feb")(ctx);
  for (let i = 0; i < times; i += 1) {
    arrows(ctx.canvasElement)[0].focus();
    arrows(ctx.canvasElement)[0].click();
    // eslint-disable-next-line no-await-in-loop -- one press after the other
    await new Promise((done) => {
      setTimeout(done);
    });
  }
};

/** The running pay period: there is no later one. */
export const Now = story(PERIOD, {
  hass: pastHass(),
  play: async (ctx) => {
    await shows(
      "21 Feb – 20 Mar",
      "This pay period, 18 days to payday",
      "Came in €3,794",
      "Spent €959",
      "Saved €1,000",
    )(ctx);
    expect(arrows(ctx.canvasElement)[1].ariaDisabled).toBe("true");
  },
});

/** Seven pay periods ago, when money was taken out of savings. */
export const TakenOut = story(
  { ...PERIOD, group: "period-taken" },
  {
    hass: pastHass(),
    play: async (ctx) => {
      await back(7)(ctx);
      await shows("21 Jul – 20 Aug", "7 pay periods ago", "Saved −€200")(ctx);
      // The focus stays on the arrow that was pressed.
      const [earlier] = arrows(ctx.canvasElement);
      expect(earlier.getRootNode().activeElement).toBe(earlier);
    },
  },
);

/** The one before this. */
export const Last = story(
  { ...PERIOD, group: "period-last" },
  {
    hass: pastHass(),
    play: async (ctx) => {
      await back(1)(ctx);
      await shows("21 Jan – 20 Feb", "Last pay period")(ctx);
    },
  },
);

/** The oldest one: the first arrow is disabled and keeps the focus. */
export const Oldest = story(
  { ...PERIOD, group: "period-oldest" },
  {
    hass: pastHass(),
    play: async (ctx) => {
      await back(13)(ctx);
      // The running one has the same months, so this one has its year.
      await shows("21 Feb – 20 Mar 2030", "12 pay periods ago")(ctx);
      const [earlier] = arrows(ctx.canvasElement);
      expect(earlier.ariaDisabled).toBe("true");
      expect(earlier.getRootNode().activeElement).toBe(earlier);
    },
  },
);

const oneLine = (el, text) => {
  const line = deepAll(el, "h2 span, p").find(
    (p) => p.textContent.trim() === text,
  );
  expect(line, text).toBeTruthy();
  expect({
    text,
    lines: Math.round(
      line.getBoundingClientRect().height /
        parseFloat(getComputedStyle(line).lineHeight),
    ),
    fits: line.scrollWidth <= line.parentElement.clientWidth + 1,
  }).toEqual({ text, lines: 1, fits: true });
};

/** Over New Year on a phone of 390 px: both lines are one line, and the years are only read out. */
export const NewYear = story(
  { ...PERIOD, count: 10 },
  {
    hass: newYearHass(),
    width: 374,
    parameters: { frameWidth: "410px" },
    play: async (ctx) => {
      await shows("18 Dec – 24 Jan", "This pay period, 32 days to payday")(ctx);
      oneLine(ctx.canvasElement, "18 Dec – 24 Jan");
      oneLine(ctx.canvasElement, "This pay period, 32 days to payday");
      const [heading] = deepAll(ctx.canvasElement, "h2");
      expect(heading.querySelector(".sr-only").textContent.trim()).toBe(
        "18 December 2031 to 24 January 2032",
      );
      const seen = heading.querySelector("[aria-hidden=true]").textContent;
      expect(seen).not.toMatch(/\d{4}/);
    },
  },
);

/** Wide. */
export const Wide = story(PERIOD, {
  hass: pastHass(),
  parameters: { frameWidth: "1100px" },
  play: shows("Came in €3,794"),
});

/** Five digits on the narrowest phone. */
export const FiveDigits = story(
  { ...PERIOD, count: 11 },
  {
    hass: pastHass((table) => {
      table.came_in.values.splice(-1, 1, 13794.5);
      table.total.values.splice(-1, 1, 12958.96);
      table.savings.values.splice(-1, 1, -11000);
      return table;
    }),
    width: 304,
    play: fits("€13,795", "€12,959", "−€11,000"),
  },
);

/** Calendar months, with `basis: month`. */
export const Months = story(
  { ...PERIOD, basis: "month", group: "period-months" },
  { hass: householdHass(), play: shows("March 2031") },
);

/** Loading. */
export const Loading = story(
  { ...PERIOD, count: 7 },
  { hass: householdHass({}, { send: never }), play: shows("Loading…") },
);

/** Empty: the bank has no history yet. */
export const Empty = story(
  { ...PERIOD, count: 5 },
  {
    hass: pastHass((table) => ({ ...table, columns: [] })),
    play: shows("There is no spending to show yet."),
  },
);

/** Error: without Fibbers Bridge. */
export const Error = story(PERIOD, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

/** An older bridge: what came in is added up here. */
export const OlderBridge = story(
  { ...PERIOD, count: 12 },
  {
    hass: pastHass(({ came_in: _, ...table }) => {
      table.reimbursed.values.splice(-1, 1, 260);
      return table;
    }),
    play: shows("Came in €4,054"),
  },
);
