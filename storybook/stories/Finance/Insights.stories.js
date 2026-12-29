import { expect, waitFor } from "storybook/test";

import {
  answering,
  DAYS,
  dayBudget,
  householdHass,
  refused,
  sync,
} from "../../src/household.js";
import { KIOSK, pastHass } from "../../src/past-household.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { inEnglish, renderCard, story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Insights",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "How is it going? How far over or under plan the spending is since payday, the last full days, what goes well and what to watch: the `insights` of fibbers-bridge's `sensor.household_day_budget`, which picks the lines and their order. The title and the lines open the window behind them; `tap_action` says where the open questions are. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const INSIGHTS = {
  type: "custom:fibbers-insights",
  tap_action: { action: "navigate", navigation_path: "/finance/accounts" },
};
const ID = "sensor.household_day_budget";
const withDay = (state) => householdHass({ [ID]: state });

/** The day budget with `insights` changed. */
const withInsights = (patch) => {
  const [state, attrs] = dayBudget();
  return withDay([
    state,
    { ...attrs, insights: attrs.insights && { ...attrs.insights, ...patch } },
  ]);
};

const line = (kind, params, opens) => ({ kind, params, opens });
const FEBRUARY = {
  month: "2031-02",
  start: "2031-02-01",
  end: "2031-02-28",
  category: "eating_out",
  label: "Eating out",
};

const circles = (canvas) =>
  deepAll(canvas, "ol li").map((li) => {
    if (deepText(li).includes("Not known yet")) return "empty";
    return deepAll(li, "svg").length ? "within" : "over";
  });

const titleColour = (canvas) =>
  deepAll(canvas, "h2 button")[0].className.match(
    /text-(orange|mint|ink)\b/,
  )[1];

/** More spent than planned: nothing calls the spending itself good. */
export const OverPlan = story(INSIGHTS, {
  hass: withInsights({
    good: [
      line("streak", { count: 3 }, "progress"),
      line("month_less", { ...FEBRUARY, amount: -26 }, "category"),
      line("saved_month", { amount: 250, month: "2031-03" }, "savings"),
    ],
  }),
  play: async ({ canvasElement }) => {
    await shows(
      "€326 over plan since payday",
      "Saved this month +€250",
      "Watch out",
      "Blinkfone, 2 days late €24",
      "Questions to answer 3",
    )({ canvasElement });
    await expect(titleColour(canvasElement)).toBe("orange");
    const text = deepText(canvasElement);
    await expect(text).not.toContain("within plan");
    await expect(text).not.toContain("Less on");
  },
});

/** Less spent than planned. */
export const UnderPlan = story(INSIGHTS, {
  hass: withDay(DAYS.under),
  play: async ({ canvasElement }) => {
    await shows(
      "€122 under plan since payday",
      "Going well",
      "Less than usual per day −€42",
      "4 days within plan",
    )({ canvasElement });
    await expect(titleColour(canvasElement)).toBe("mint");
    await expect(circles(canvasElement)).toEqual([
      "within",
      "within",
      "over",
      "within",
      "within",
      "within",
      "within",
    ]);
  },
});

/** Less than a euro a day from the plan. */
export const OnPlan = story(INSIGHTS, {
  hass: withInsights({
    plan: {
      per_day: 60.17,
      days: 10,
      planned: 601.7,
      spent: 610.7,
      difference: -9,
    },
  }),
  play: async ({ canvasElement }) => {
    await shows("On plan since payday")({ canvasElement });
    await expect(titleColour(canvasElement)).toBe("ink");
  },
});

const noTitle = async (canvas) => {
  await expect(deepAll(canvas, "h2, ol")).toHaveLength(0);
};

/** Payday itself: no full day yet to compare with the plan. */
export const Payday = story(INSIGHTS, {
  hass: withInsights({ plan: null, days: [], streak: 0 }),
  play: async (ctx) => {
    await shows("Watch out")(ctx);
    await noTitle(ctx.canvasElement);
  },
});

/** Three days after payday: only those days. */
export const FewDays = story(INSIGHTS, {
  hass: withInsights({ days: dayBudget()[1].insights.days.slice(-3) }),
  play: async (ctx) => {
    await shows("since payday")(ctx);
    await expect(circles(ctx.canvasElement)).toEqual([
      "within",
      "within",
      "over",
    ]);
  },
});

/** A day the bank hasn't reported is empty. */
export const UnknownDay = story(INSIGHTS, {
  hass: withInsights({
    days: dayBudget()[1].insights.days.map((d, i) =>
      i === 6 ? { ...d, spent: 0, known: false, within: false } : d,
    ),
  }),
  play: async (ctx) => {
    await shows("Not known yet")(ctx);
    await expect(circles(ctx.canvasElement).at(-1)).toBe("empty");
  },
});

/** The other things to watch. */
export const ShortAndMore = story(INSIGHTS, {
  hass: withInsights({
    watch: [
      line("bills_short", { amount: 93.1, date: "2031-03-20" }, "bills"),
      line("month_more", { ...FEBRUARY, amount: 43 }, "category"),
    ],
  }),
  play: shows(
    "Short for the fixed costs until 20 Mar €93",
    "More than usual on eating out +€43",
  ),
});

/** The questions come after two other lines. */
export const ThreeToWatch = story(INSIGHTS, {
  hass: withInsights({
    watch: [
      line("late", { name: "Blinkfone", days: 2, amount: 24 }, "bills"),
      line("month_more", { ...FEBRUARY, amount: 43 }, "category"),
      line("questions", { count: 3 }, "accounts"),
    ],
  }),
  width: 360,
  play: fits(
    "Blinkfone, 2 days late",
    "More than usual on eating out",
    "Questions to answer 3",
  ),
});

/** Taken out of savings, which opens the savings. */
export const TakenOut = story(INSIGHTS, {
  hass: withInsights({
    watch: [line("taken", { amount: 200, count: 2 }, "savings")],
  }),
  play: async (ctx) => {
    await shows("Taken out of savings, 2 times −€200")(ctx);
    await press(ctx.canvasElement, "Taken out of savings");
    await shows(
      "Saved per month",
      "now €7,450",
    )({ canvasElement: document.body });
  },
});

/** The category that has the name of everything fixed. */
export const OtherBills = story(INSIGHTS, {
  hass: withInsights({
    watch: [
      line(
        "month_more",
        { ...FEBRUARY, label: "Fixed costs", amount: 60 },
        "category",
      ),
    ],
  }),
  play: shows("More than usual on other bills +€60"),
});

/** One the bridge itself calls "Bills". */
export const OtherBillsByLabel = story(INSIGHTS, {
  hass: withInsights({
    watch: [
      line(
        "month_more",
        { ...FEBRUARY, label: "Bills", amount: 60 },
        "category",
      ),
    ],
  }),
  play: shows("More than usual on other bills +€60"),
});

/** A new household on payday: nothing to say yet. */
export const Empty = story(INSIGHTS, {
  hass: withInsights({ plan: null, days: [], good: [], watch: [] }),
  play: shows("Not known yet"),
});

/** A kind this version doesn't have is left out. */
export const NewerBridge = story(INSIGHTS, {
  hass: withInsights({ good: [line("something_new", {}, "savings")] }),
  play: async (ctx) => {
    await shows("Watch out")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Going well");
  },
});

/** No payments yet. */
export const NoInsights = story(INSIGHTS, {
  hass: withDay([dayBudget()[0], { ...dayBudget()[1], insights: null }]),
  play: shows("Not known yet"),
});

/** Long names and large amounts at 320 px. */
export const Narrow = story(INSIGHTS, {
  hass: withInsights({
    good: [line("saved_month", { amount: 12345.67 }, "savings")],
    watch: [
      line(
        "late",
        {
          name: "Alexandrina-Wilhelminaverzekeringsmaatschappijen",
          days: 12,
          amount: 12345.67,
        },
        "bills",
      ),
    ],
  }),
  width: 320,
  play: fits("+€12,346", "12 days late"),
});

/** Loading. */
export const Loading = story(INSIGHTS, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Error: the sensor is unavailable. */
export const Error = story(INSIGHTS, {
  hass: withDay(["unavailable", {}]),
  play: shows("Try again"),
});

/** A line opens the window behind it. */
export const OpensBills = story(INSIGHTS, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Blinkfone");
    await shows(
      "Rent and fixed costs",
      "€1,099 still to pay.",
    )({ canvasElement: document.body });
  },
});

/** Without `tap_action` the questions are a line, not a button. */
export const NoAction = story(
  { type: "custom:fibbers-insights" },
  {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Questions to answer")(ctx);
      const buttons = deepAll(ctx.canvasElement, "button").map(deepText);
      await expect(buttons.join()).not.toContain("Questions");
    },
  },
);

/** The title opens the sum behind it. */
export const OpensProgress = story(INSIGHTS, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "over plan");
    await shows(
      "Are we on plan?",
      "more spent than planned",
    )({
      canvasElement: document.body,
    });
  },
});

/**
 * The questions line goes to its page and on to the card there. The page
 * stands below here already; Home Assistant would show it after the tap.
 */
export const OpensQuestions = {
  render: () => {
    const page = document.createElement("div");
    const space = document.createElement("div");
    space.style.height = "1500px";
    page.append(
      renderCard(INSIGHTS, householdHass()),
      space,
      renderCard({ type: "custom:fibbers-questions" }, householdHass()),
    );
    return page;
  },
  ...inEnglish(async ({ canvasElement }) => {
    const { pathname, search } = window.location;
    await press(canvasElement, "Questions to answer");
    await expect(window.location.pathname).toBe("/finance/accounts");
    window.history.replaceState(null, "", pathname + search);
    const card = canvasElement.querySelector("fibbers-questions");
    await waitFor(() => {
      const [heading] = deepAll(card, "h2");
      expect(card.shadowRoot.activeElement).toBe(heading);
      const { top } = heading.getBoundingClientRect();
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThan(window.innerHeight);
    });
  }),
};

/** Someone who isn't an admin gets there too, and reads why there is nothing to answer. */
export const OpensQuestionsNotAdmin = {
  render: () => {
    const page = document.createElement("div");
    const space = document.createElement("div");
    space.style.height = "1500px";
    const hass = householdHass(
      { "sensor.examplebank_sam_last_sync": sync("Sam", 2, 21) },
      { send: answering({ questions: refused }) },
    );
    page.append(
      renderCard(INSIGHTS, hass),
      space,
      renderCard({ type: "custom:fibbers-questions" }, hass),
    );
    return page;
  },
  ...inEnglish(async ({ canvasElement }) => {
    const { pathname, search } = window.location;
    await press(canvasElement, "Questions to answer");
    window.history.replaceState(null, "", pathname + search);
    const card = canvasElement.querySelector("fibbers-questions");
    await waitFor(() => {
      const [heading] = deepAll(card, "h2");
      expect(card.shadowRoot.activeElement).toBe(heading);
      expect(deepText(card)).toContain("Only a Home Assistant admin");
    });
  }),
};

/**
 * With only shops without a category left, it goes on to the first "Pick a
 * category" of the money list. A view can have a second questions card that
 * doesn't show.
 */
export const OpensFirstPick = {
  render: () => {
    const page = document.createElement("div");
    const hass = pastHass(
      undefined,
      {},
      {
        questions: () => ({
          questions: [{ ...KIOSK, kind: "category", total: 38.4, count: 4 }],
        }),
      },
    );
    const questions = { type: "custom:fibbers-questions", categories: false };
    const hidden = document.createElement("div");
    hidden.style.display = "none";
    hidden.append(renderCard(questions, hass));
    page.append(
      renderCard(INSIGHTS, hass),
      hidden,
      renderCard({ type: "custom:fibbers-money-flow-list" }, hass),
      renderCard(questions, hass),
    );
    return page;
  },
  ...inEnglish(async ({ canvasElement }) => {
    const { pathname, search } = window.location;
    await press(canvasElement, "Questions to answer");
    window.history.replaceState(null, "", pathname + search);
    const list = canvasElement.querySelector("fibbers-money-flow-list");
    await waitFor(() => {
      const [pick] = deepAll(list, "[data-pick]");
      expect(pick).toBeTruthy();
      expect(list.shadowRoot.activeElement).toBe(pick);
    });
  }),
};

const SO_FAR = {
  days: dayBudget()[1].insights.days.map((d) =>
    d.date === "2031-03-02"
      ? { ...d, spent: 37, known: false, within: null }
      : d,
  ),
};

/** The bank isn't done with yesterday: what is known, on stripes. */
export const DaySoFar = story(INSIGHTS, {
  hass: withInsights(SO_FAR),
  play: shows("€37 Sunday, €37 so far, not complete"),
});

/** The same in Dutch and light, with a large amount, at 320 px. */
export const DaySoFarDutch = {
  ...story(INSIGHTS, {
    hass: withInsights({
      days: SO_FAR.days.map((d) => (d.known ? d : { ...d, spent: 1234 })),
    }),
    width: 320,
    play: fits("tot nu toe, niet compleet"),
  }),
  globals: { language: "nl" },
};
