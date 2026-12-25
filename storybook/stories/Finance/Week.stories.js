import { expect, waitFor } from "storybook/test";

import {
  answering,
  DAYS,
  dayBudget,
  householdHass,
  pastDay,
  pastDays,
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
  title: "Cards/Finance/Week",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What do the next days look like? The budget of the next seven days from fibbers-bridge's `sensor.household_day_budget`, against a usual day (the dashed line), with the income, bills, savings and holidays on each. The arrows, or a swipe on a phone, go back seven days at a time to what was spent, next to the plan of the pay period. Columns on a phone, a list from 800 px. A day opens its window. Invented household, today is Monday 3 March 2031.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const WEEK = { type: "custom:fibbers-week" };
const DAY = { type: "custom:fibbers-finance-day" };
const ID = "sensor.household_day_budget";
const withDay = (state) => householdHass({ [ID]: state });

const patched = (patch, options) => {
  const [state, attrs] = dayBudget(options);
  return withDay([state, { ...attrs, ...patch }]);
};

const LONG = "Alexandrina-Wilhelmina van Oranje-Nassau Verzekeringen";
const manyBills = {
  fixed_costs_due: Array.from({ length: 100 }, (_, i) => ({
    name: `${LONG} ${i + 1}`,
    owner: LONG,
    due_date: "2031-03-04",
    amount: 12345.67,
    status: "open",
  })),
};

/** Columns: a dot per event, with its name for screen readers. */
export const Filled = story(WEEK, {
  hass: householdHass(),
  play: shows(
    "Next 7 days 3 – 9 Mar",
    "usual €90",
    "Mon 3",
    "Haven Insurance −€118",
    "Rent −€845",
    "Harbour Day",
  ),
});

/** From 800 px a list, with the events in words. */
export const Wide = {
  ...story(WEEK, {
    hass: householdHass(),
    play: async (ctx) => {
      await shows("Today", "Fri 7")(ctx);
      const [columns, list] = deepAll(ctx.canvasElement, "ol");
      await expect(columns).not.toBeVisible();
      await expect(list).toBeVisible();
      // The name of a day's button starts with the day as it is shown.
      const rows = deepAll(list, "button");
      await expect(rows).toHaveLength(7);
      rows.forEach((row) =>
        expect(row.getAttribute("aria-label")).toMatch(
          new RegExp(`^${deepText(row.firstElementChild).trim()}, `),
        ),
      );
      await expect(rows[0].getAttribute("aria-label")).toMatch(
        /^Today, Monday 3 March, /,
      );
    },
  }),
  globals: { frame: "desktop" },
};

/** Today is over budget; an income raises the days after it. */
export const Mixed = story(WEEK, {
  hass: patched(
    { today: { date: "2031-03-03", budget: 30, spent: 45, left: -15 } },
    { week: [0, 32, 32, 96, 96, 96, 96] },
  ),
  play: shows("−€15", "€0", "€32", "€96"),
});

/** Without a usual day: no dashed line and no legend, green or red. */
export const NoUsualDay = story(WEEK, {
  hass: patched({ usual_per_day: null }),
  play: async (ctx) => {
    await shows("Next 7 days")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("usual");
    await expect(
      deepAll(ctx.canvasElement, ".bg-card2 .bg-amberbg"),
    ).toHaveLength(0);
  },
});

/** Large amounts and a hundred bills on one day, at 320 px. */
export const Narrow = story(WEEK, {
  hass: patched(manyBills, { spent: 12387.72, week: Array(7).fill(12345.67) }),
  width: 320,
  play: fits("Next 7 days", "−12k", "12k"),
});

/** Loading. */
export const Loading = story(WEEK, {
  hass: withDay(["unknown", {}]),
  play: shows("Loading…"),
});

/** Empty: the sensor has no days yet. */
export const Empty = story(WEEK, {
  hass: withDay(["0", {}]),
  play: shows("The day budget has no days yet."),
});

/** Error: the sensor is unavailable. */
export const Error = story(WEEK, {
  hass: withDay(["unavailable", {}]),
  play: shows("Try again"),
});

/** A day opens its window. */
export const OpensDay = story(WEEK, {
  hass: withDay(DAYS.spent),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Rent");
    await shows(
      "€42 on Fri 7 Mar",
      "Move to savings −€350.00",
    )({
      canvasElement: document.body,
    });
  },
});

/** A day's window: what comes in and what goes out. */
export const DayWindow = story(
  { ...DAY, date: "2031-03-07" },
  {
    hass: householdHass(),
    play: shows(
      "Comes in Care allowance, Robin €87.00",
      "Goes out Rent Joint −€845.00",
      "Move to savings −€350.00",
      "Already taken off your €42.",
    ),
  },
);

/** A day without income or bills. */
export const DayWindowQuiet = story(
  { ...DAY, date: "2031-03-04" },
  {
    hass: householdHass(),
    play: shows("No income or fixed costs expected on this day."),
  },
);

/** A hundred bills with long names, at 320 px. */
export const DayWindowNarrow = story(
  { ...DAY, date: "2031-03-04" },
  {
    hass: patched(manyBills),
    width: 320,
    play: fits(`${LONG} 100`, "−€12,345.67"),
  },
);

/** The window stayed open past midnight. */
export const DayWindowPast = story(
  { ...DAY, date: "2031-03-02" },
  {
    hass: householdHass(),
    play: shows("This day is no longer in the day budget."),
  },
);

// ---- back in weeks ------------------------------------------------------------

const EARLIER = "Seven days earlier";
const LATER = "Seven days later";
const DUTCH = { "Zeven dagen eerder": EARLIER, "Zeven dagen later": LATER };

const labels = (canvas) =>
  deepAll(canvas, "button").map((b) => b.getAttribute("aria-label") ?? "");
const button = (canvas, label) =>
  deepAll(canvas, "button").find((b) => {
    const name = b.getAttribute("aria-label");
    return (DUTCH[name] ?? name) === label;
  });
const card = (canvas) => deepAll(canvas, "fibbers-week")[0];

/** Tap ‹ `times` times, one after the other. */
const back = async (canvas, times = 1) => {
  for (let i = 0; i < times; i += 1) {
    button(canvas, EARLIER).click();
    // eslint-disable-next-line no-await-in-loop -- as someone taps
    await card(canvas).updateComplete;
  }
};
const heading = (canvas) =>
  deepText(deepAll(canvas, "[aria-live]")[0]).replace(/\s+/g, " ").trim();
const reads = (canvas, text) =>
  waitFor(() => expect(heading(canvas)).toBe(text));

/** A household whose bridge answers `days` like this. */
const withDays = (days) => householdHass({}, { send: answering({ days }) });

const OPEN = pastDay(
  "2031-03-02",
  { Groceries: 20.4, "Eating out": 16.6 },
  { budget: 60.17, complete: false },
);
const SO_FAR = withDays(pastDays({ "2031-03-02": OPEN }));

const at = (steps, opts, play) =>
  story(WEEK, {
    ...opts,
    play: async (ctx) => {
      await waitFor(() =>
        expect(button(ctx.canvasElement, EARLIER)).toBeTruthy(),
      );
      await back(ctx.canvasElement, steps);
      await play?.(ctx);
    },
  });

/** One step back: what the last seven days spent, with a colour and a sign. */
export const LastWeek = at(1, { hass: SO_FAR }, async ({ canvasElement }) => {
  await reads(canvasElement, "Last 7 days 24 Feb – 2 Mar · €432 spent");
  await waitFor(() =>
    expect(labels(canvasElement)).toEqual(
      expect.arrayContaining([
        "Tue 25, Tuesday 25 February, €140 spent, over budget",
        "Wed 26, Wednesday 26 February, €29 spent, within budget",
        "Sun 2, Sunday 2 March, €37 spent, not complete",
        "Sun 2, Sunday 2 March, €37 spent, not complete, Groceries €20, Eating out €17, So far",
      ]),
    ),
  );
  await expect(button(canvasElement, LATER).disabled).toBe(false);
});

/** The same from 800 px: the categories in words, and the button in the header. */
export const LastWeekWide = {
  ...at(1, { hass: SO_FAR }, async ({ canvasElement }) => {
    await shows("Eating out €17", "So far", "Next 7 days")({ canvasElement });
  }),
  globals: { frame: "desktop" },
};

/** In Dutch and light, at 390 px. */
export const LastWeekDutch = {
  ...at(1, { hass: SO_FAR, width: 390 }),
  globals: { language: "nl", theme: "light" },
};

/** Further back the range is the title. */
export const TwoWeeksBack = at(
  2,
  { hass: householdHass(), width: 360 },
  async ({ canvasElement }) => {
    await reads(canvasElement, "17 – 23 Feb €378 spent");
  },
);

/** The oldest, over two months: nothing before the first payments, and no way further. */
export const Oldest = {
  ...story(WEEK, {
    hass: householdHass(),
    play: async ({ canvasElement }) => {
      for (const text of [
        "Last 7 days 24 Feb – 2 Mar · €479 spent",
        "17 – 23 Feb €378 spent",
        "10 – 16 Feb €378 spent",
        "3 – 9 Feb €378 spent",
        "27 Jan – 2 Feb €356 spent",
      ]) {
        // eslint-disable-next-line no-await-in-loop -- one view after the other
        await back(canvasElement);
        // eslint-disable-next-line no-await-in-loop
        await reads(canvasElement, text);
      }
      await expect(button(canvasElement, EARLIER).disabled).toBe(true);
      const january = labels(canvasElement).filter((l) =>
        l.includes("January"),
      );
      // In the columns and in the rows: from the 28th on.
      await expect(january).toHaveLength(8);
    },
  }),
};

/** No plan was kept: grey, without a sign. */
export const NoBudgets = at(
  1,
  {
    hass: withDays((q) => {
      const found = pastDays()(q);
      return {
        ...found,
        days: found.days.map((d) => ({
          ...d,
          budget: null,
          budget_source: null,
          within: null,
        })),
      };
    }),
  },
  async ({ canvasElement }) => {
    await reads(canvasElement, "Last 7 days 24 Feb – 2 Mar · €479 spent");
    await expect(labels(canvasElement).join()).not.toMatch(/budget|complete/);
  },
);

const ODD = pastDays({
  "2031-02-28": pastDay("2031-02-28", { Shopping: 1234.4 }, { budget: 60.17 }),
  "2031-03-01": pastDay("2031-03-01", { Shopping: -45.2 }, { budget: 60.17 }),
  "2031-03-02": pastDay(
    "2031-03-02",
    { Groceries: 21, "Eating out": 12, Transport: 8, Shopping: 4 },
    { budget: 60.17 },
  ),
});

/** A thousand on a phone, and a refund larger than the spending: no colour. */
export const LargeAndRefund = at(
  1,
  { hass: withDays(ODD), width: 320 },
  async (ctx) => {
    await fits("1.2k", "−€45")(ctx);
    await expect(labels(ctx.canvasElement)).toContain(
      "Sat 1, Saturday 1 March, −€45 spent",
    );
  },
);

/** More than two categories, from 800 px. */
export const ManyCategories = {
  ...at(1, { hass: withDays(ODD) }, async (ctx) => {
    await fits("Groceries €21", "+2")(ctx);
  }),
  globals: { frame: "desktop" },
};

/** Loading for longer than a moment: seven grey columns. */
export const LoadingDays = at(
  1,
  { hass: withDays(() => new Promise(() => {})) },
  async ({ canvasElement }) => {
    await reads(canvasElement, "Last 7 days 24 Feb – 2 Mar");
    await waitFor(() =>
      expect(deepAll(canvasElement, ".animate-pulse")).toHaveLength(14),
    );
  },
);

const failing = () => {
  let asked = 0;
  return withDays((q) => {
    asked += 1;
    if (asked < 2) throw new globalThis.Error("The bank store is busy");
    return pastDays()(q);
  });
};

/** Failed: the arrows still work, and trying again brings the days. */
export const FailedDays = at(
  1,
  { hass: failing() },
  async ({ canvasElement }) => {
    await shows("Couldn't load these days")({ canvasElement });
    await expect(button(canvasElement, LATER).disabled).toBe(false);
    await press(canvasElement, "Try again");
    await reads(canvasElement, "Last 7 days 24 Feb – 2 Mar · €479 spent");
  },
);

/** The same from 800 px, in light. */
export const FailedDaysWide = {
  ...at(
    1,
    {
      hass: withDays(() => {
        throw new globalThis.Error("The bank store is busy");
      }),
    },
    shows("Couldn't load these days", "Try again"),
  ),
  globals: { frame: "desktop", theme: "light" },
};

/** Back with one tap; the focus goes to ‹, as the button is gone. */
export const JumpBack = at(
  2,
  { hass: householdHass() },
  async ({ canvasElement }) => {
    await reads(canvasElement, "17 – 23 Feb €378 spent");
    await press(canvasElement, "Next 7 days");
    await reads(canvasElement, "Next 7 days 3 – 9 Mar");
    await waitFor(() =>
      expect(card(canvasElement).shadowRoot.activeElement).toBe(
        button(canvasElement, EARLIER),
      ),
    );
    await expect(button(canvasElement, LATER).disabled).toBe(true);
  },
);

// A finger from one point to another, over the middle day.
const swipe = (canvas, dx, dy) => {
  const target = deepAll(canvas, "ol li button")[3];
  const touch = (x, y) =>
    new Touch({ identifier: 1, target, clientX: x, clientY: y });
  const send = (type, touches, changedTouches) =>
    target.dispatchEvent(
      new TouchEvent(type, {
        bubbles: true,
        composed: true,
        cancelable: true,
        touches,
        changedTouches,
      }),
    );
  send("touchstart", [touch(150, 300)], [touch(150, 300)]);
  send("touchend", [], [touch(150 + dx, 300 + dy)]);
  target.click();
};

/** A swipe goes back and forward and opens no day; scrolling does neither. */
export const Swipe = story(WEEK, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    await reads(canvasElement, "Next 7 days 3 – 9 Mar");
    swipe(canvasElement, 90, 12);
    await reads(canvasElement, "Last 7 days 24 Feb – 2 Mar · €479 spent");
    swipe(canvasElement, 60, 200);
    swipe(canvasElement, 90, 10);
    await reads(canvasElement, "17 – 23 Feb €378 spent");
    swipe(canvasElement, -90, 10);
    await reads(canvasElement, "Last 7 days 24 Feb – 2 Mar · €479 spent");
  },
});

const SAME_HEIGHT = async ({ canvasElement }) => {
  const height = () => card(canvasElement).getBoundingClientRect().height;
  await reads(canvasElement, "Next 7 days 3 – 9 Mar");
  const first = height();
  const seen = [];
  for (let i = 0; i < 5; i += 1) {
    // eslint-disable-next-line no-await-in-loop -- one state after the other
    await back(canvasElement);
    for (let n = 0; n < 9; n += 1) {
      seen.push(height());
      // eslint-disable-next-line no-await-in-loop
      await new Promise((done) => {
        setTimeout(done, 60);
      });
    }
  }
  await expect(new Set(seen)).toEqual(new Set([first]));
};

// Fine, slow, failed and fine again.
const uneven = () =>
  withDays((q) => {
    if (q.start === "2031-02-17")
      return new Promise((done) => {
        setTimeout(() => done(pastDays()(q)), 420);
      });
    if (q.start === "2031-02-10") throw new globalThis.Error("busy");
    return pastDays({ "2031-03-02": OPEN })(q);
  });

/** As high in every state: next, past, loading, grey, failed and the oldest. */
export const KeepsItsHeight = story(WEEK, {
  hass: uneven(),
  width: 360,
  play: SAME_HEIGHT,
});
export const KeepsItsHeightNarrow = story(WEEK, {
  hass: uneven(),
  width: 320,
  play: SAME_HEIGHT,
});
export const KeepsItsHeightWide = {
  ...story(WEEK, { hass: uneven(), play: SAME_HEIGHT }),
  globals: { frame: "desktop" },
};

// ---- the window of a past day -------------------------------------------------

// The answers are shared by command: a window with its own needs a bank that
// synced at another moment.
const windowOf = (minutes, days) =>
  householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, minutes) },
    { send: answering({ days }) },
  );
const PAST = { ...DAY, past: true };

/** From the card: what was spent, and below it the budget of the day. */
export const OpensPastDay = at(
  1,
  { hass: SO_FAR },
  async ({ canvasElement }) => {
    await reads(canvasElement, "Last 7 days 24 Feb – 2 Mar · €432 spent");
    button(
      canvasElement,
      "Sun 2, Sunday 2 March, €37 spent, not complete",
    ).click();
    await shows(
      "€37 so far on Sun 2 Mar",
      "Budget €60",
    )({
      canvasElement: document.body,
    });
  },
);

/** The payments add up to the title; the fixed costs are apart. */
export const PastDayWindow = story(
  { ...PAST, date: "2031-02-27" },
  {
    hass: windowOf(
      61,
      pastDays(
        {
          "2031-02-27": pastDay(
            "2031-02-27",
            { Groceries: 20, "Eating out": 9.4 },
            { open: 9 },
          ),
        },
        {
          fixed: [
            {
              id: "fixed",
              date: "2031-02-27",
              time: null,
              amount: -31,
              title: "Polder Water",
              counterparty: "Polder Water",
              category: "utilities",
              category_label: "Utilities",
              kind: "expense",
              account: "Sam",
            },
          ],
        },
      ),
    ),
    play: shows(
      "Paid, not booked yet −€9.00",
      "Fresh Corner Groceries, 18:42 −€20.00",
      "Noodle Bar Eating out, 17:42 −€9.40",
      "Fixed costs, not counted Polder Water Utilities −€31.00",
    ),
  },
);

/** Not complete, and no fixed costs. In Dutch at 360 px. */
export const PastDayOpen = {
  ...story(
    { ...PAST, date: "2031-03-02" },
    {
      hass: windowOf(62, pastDays({ "2031-03-02": OPEN })),
      width: 360,
      play: fits("Er kunnen nog betalingen bijkomen."),
    },
  ),
  globals: { language: "nl", theme: "light" },
};

/** Nothing spent. */
export const PastDayQuiet = story(
  { ...PAST, date: "2031-02-20" },
  {
    hass: windowOf(63, pastDays({ "2031-02-20": pastDay("2031-02-20", {}) })),
    play: async (ctx) => {
      await shows("Nothing spent.")(ctx);
      await expect(deepText(ctx.canvasElement)).not.toContain("Fixed costs");
    },
  },
);

/** A payment opens the window to change its category, for an admin only. */
export const PastDayPayment = story(
  { ...PAST, date: "2031-02-21" },
  {
    hass: windowOf(
      64,
      pastDays({ "2031-02-21": pastDay("2031-02-21", { Groceries: 20 }) }),
    ),
    play: async ({ canvasElement }) => {
      await press(canvasElement, "Fresh Corner");
      await shows("Pick a category")({ canvasElement: document.body });
    },
  },
);
export const PastDayNoAdmin = story(
  { ...PAST, date: "2031-02-22" },
  {
    hass: {
      ...windowOf(
        65,
        pastDays({ "2031-02-22": pastDay("2031-02-22", { Groceries: 20 }) }),
      ),
      user: { is_admin: false },
    },
    play: async ({ canvasElement }) => {
      await shows("Fresh Corner")({ canvasElement });
      await expect(deepAll(canvasElement, "button")).toHaveLength(0);
    },
  },
);

// ---- a day that goes past the scale -----------------------------------------

/** The last seven days with these amounts, and what a day usually costs. */
const spentIn = (amounts, usual) => {
  const [state, attrs] = dayBudget();
  const own = Object.fromEntries(
    amounts.map((amount, i) => {
      const date = `2031-0${i < 5 ? 2 : 3}-${String(i < 5 ? 24 + i : i - 4).padStart(2, "0")}`;
      return [date, pastDay(date, { Groceries: amount }, { budget: 60.17 })];
    }),
  );
  return householdHass(
    { [ID]: [state, { ...attrs, usual_per_day: usual }] },
    { send: answering({ days: pastDays(own) }) },
  );
};

const shown = (canvas, selector) =>
  deepAll(canvas, selector).filter((el) => {
    const { width, height } = el.getBoundingClientRect();
    return width && height && getComputedStyle(el).visibility === "visible";
  });

/** The line of a usual day is above every amount, and `cut` days are cut off. */
const lineIsClear =
  (cut) =>
  async ({ canvasElement }) => {
    await waitFor(() => {
      expect(heading(canvasElement)).toContain("spent");
      expect(shown(canvasElement, "[data-cut]")).toHaveLength(cut);
    });
    const bottoms = shown(canvasElement, "[data-usual]").map(
      (el) => el.getBoundingClientRect().bottom,
    );
    const tops = shown(canvasElement, "[data-amount]").map((el) => {
      const text = document.createRange();
      text.selectNodeContents(el);
      return text.getBoundingClientRect().top;
    });
    if (bottoms.length)
      expect(Math.max(...bottoms)).toBeLessThan(Math.min(...tops));
  };

const EXPENSIVE = [310, 155, 70, 95, 0, 8, 25];
const expensive = (width, amounts = EXPENSIVE, usual = 60, cut = 1) =>
  at(1, { hass: spentIn(amounts, usual), width }, lineIsClear(cut));

/** One expensive day: cut off at three usual days, so the line stays clear. */
export const ExpensiveDay = expensive(360);
export const ExpensiveDayNarrow = expensive(320);
export const ExpensiveDayPhone = expensive(390);
/** On a desktop: the bar has the same break at its end. */
export const ExpensiveDayWide = expensive(1100);
export const ExpensiveDayLight = {
  ...expensive(360),
  globals: { theme: "light" },
};

/** Exactly three usual days fits, a cent more doesn't. */
export const ThreeUsualDays = expensive(
  360,
  [180, 20, 0, 60, 8, 25, 31],
  60,
  0,
);
export const JustOver = expensive(360, [180.01, 20, 0, 60, 8, 25, 31]);

/** A small usual day: every day far above it is cut off. */
export const SmallUsualDay = expensive(320, [40, 16, 15, 3, 0, 22, 9], 5, 3);

/** Nobody knows what is usual: the highest day fills the scale. */
export const ExpensiveWithoutUsual = expensive(360, EXPENSIVE, null, 0);
