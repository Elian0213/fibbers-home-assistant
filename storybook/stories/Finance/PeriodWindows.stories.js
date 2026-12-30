import { expect, waitFor } from "storybook/test";
import { sync } from "../../src/household.js";
import { moneyFlow, pastHass } from "../../src/past-household.js";
import { closeDialog, deepAll, deepText, press } from "../../src/shows.js";
import { inEnglish, renderCard, story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Pay Period Windows",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The windows that open from the pay period cards. They show the same pay period as the page. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const PERIOD = { type: "custom:fibbers-period" };
const TREND = { type: "custom:fibbers-category-trend" };
const text = (el) => deepText(el).replace(/\s+/g, " ").trim();
const dialog = () => deepAll(document.body, "[role=dialog]")[0];
const windowText = () => text(dialog());

/** Passes once the window is open and shows every text. */
const inWindow = (...texts) =>
  waitFor(() => {
    expect(dialog()).toBeTruthy();
    const shown = windowText();
    texts.forEach((t) => expect(shown).toContain(t));
  });

/** Open the window behind `button` of a card. */
const opens = (config, button, play, hass = pastHass()) =>
  story(config, {
    hass,
    play: async (ctx) => {
      await press(ctx.canvasElement, button);
      await play(ctx);
    },
  });

/** The same, with the page on an earlier pay period. */
const earlier = (config, start, button, ...texts) => {
  const group = `window-${start}-${button}`;
  return {
    render: () => {
      const both = document.createElement("div");
      const hass = pastHass();
      const growth = renderCard(
        { type: "custom:fibbers-savings-growth", group },
        hass,
      );
      both.append(renderCard({ ...config, group }, hass), growth);
      growth.month.select(start);
      return both;
    },
    ...inEnglish(async (ctx) => {
      await press(ctx.canvasElement, button);
      await inWindow(...texts);
    }),
  };
};

/** Came in: who it came from, and six pay periods. */
export const CameIn = opens(PERIOD, "Came in", () =>
  inWindow(
    "Money in This pay period, 21 Feb – 20 Mar",
    "+€3,794 came in so far. That is €118 less than usual. €87 still comes on 7 Mar.",
    "Northwind Ltd Fri 28 Feb, Robin +€1,960.00",
    "Last six pay periods",
    "usual, €3,912",
    "€3,844 Jan",
    "€3,794 Feb",
    "See these 4 payments",
  ),
);

/** What was paid back is a line of its own, and in the total. */
export const CameInPaidBack = opens(
  PERIOD,
  "Came in",
  () => inWindow("Tax Office", "Paid back Alex, Robin +€260.00"),
  // Its own last sync: the answers are shared by command, and Came In asks the same.
  pastHass(
    undefined,
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, 7) },
    {
      money_flow: moneyFlow((all) => [
        ...all,
        ...["Alex", "Robin"].map((title) => ({
          ...all.find((r) => r.flow === "in"),
          id: `back-${title}`,
          kind: "reimbursement",
          income: null,
          amount: 130,
          title,
          counterparty: title,
        })),
      ]),
    },
  ),
);

/** Spent: the payments of the period that went out, a refund among them. */
export const Spent = opens(PERIOD, "Spent", async () => {
  await inWindow(
    "Spent: €958.96",
    "Noodle Bar Eating out, Sam −€31.20",
    "Gadget Hub Refund, Robin +€24.95",
  );
  expect(windowText()).not.toContain("Transfers");
});

/** Saved: only the moves of this period. */
export const Saved = opens(PERIOD, "Saved", async () => {
  await inWindow(
    "Saved This pay period, 21 Feb – 20 Mar",
    "€1,000 went to savings.",
    "+€1,000.00",
  );
  expect(windowText()).not.toContain("January");
});

/** One category: the shops, and six pay periods; orange above usual. */
export const Category = opens(TREND, "Eating out", () =>
  inWindow(
    "Eating out This pay period, 21 Feb – 20 Mar",
    "€136 spent so far. That is €9 more than usual, with 18 days to go.",
    "Where it went 6 payments",
    "Noodle Bar 3 payments −€63.80",
    "Pizza Planet 2 payments −€52.75",
    "Taco Stand 1 payment −€19.80",
    "usual, €128",
    "Dec : €165, above usual",
    "Jan : €88",
    "Feb : €136, above usual",
    "See these 6 payments",
  ),
);

/** A category of an earlier period, with the six up to it. */
export const CategoryEarlier = earlier(
  TREND,
  "2030-07-21",
  "Eating out",
  "Eating out 7 pay periods ago, 21 Jul – 20 Aug",
  "€173 spent. That is €45 more than usual.",
  "Jul : €173, above usual",
);

/** All payments: a move once, and the category that is still to pick. */
export const AllPayments = opens(TREND, "All payments", async () => {
  await inWindow(
    "This pay period, 21 Feb – 20 Mar",
    "All Out −€959 In +€3,794 Moved €1,200",
    "Sun 2 Mar −€83.30 spent Noodle Bar Eating out, Sam −€31.20",
    "Robin to Joint Transfer €200.00",
    "To savings Savings, Joint to Trip pot €1,000.00",
    "Corner Kiosk No category yet, Sam −€9.60",
    "Northwind Ltd Salary, Robin +€1,960.00",
  );
  expect(windowText().match(/Robin to Joint/g)).toHaveLength(1);
  await press(dialog(), "Show earlier days");
  await inWindow("Metro Card Transport, Robin −€8.15");
});

/** Something in the category of savings is moved, not spent: it isn't in what the day cost. */
export const MovedIsNotSpent = opens(
  TREND,
  "All payments",
  async () => {
    await inWindow("Sun 2 Mar −€83.30 spent", "Put aside");
    const moved = deepAll(dialog(), "button").map(deepText).join();
    expect(moved).not.toContain("Put aside");
  },
  pastHass(
    undefined,
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, 8) },
    {
      money_flow: moneyFlow((all) => [
        {
          ...all.find((r) => r.flow === "out"),
          id: "aside",
          flow: "moved",
          kind: "expense",
          category: "sparen",
          amount: 25,
          title: "Put aside",
          counterparty: "Put aside",
        },
        ...all,
      ]),
    },
  ),
);

/** The tabs and the search go through the bridge. */
export const AllPaymentsFiltered = opens(TREND, "All payments", async () => {
  await inWindow("Noodle Bar");
  await press(dialog(), "+€3,794");
  await waitFor(() => expect(windowText()).not.toContain("Noodle Bar"));
  await inWindow("Harbor Café");
  await press(dialog(), "Moved");
  await inWindow("Robin to Joint");
});

/** All payments of an earlier period. */
export const AllPaymentsEarlier = earlier(
  TREND,
  "2031-01-21",
  "All payments",
  "Last pay period, 21 Jan – 20 Feb",
  "−€845.00",
);

/** By pay period, on a phone or in a wide window as the screen is. */
export const ByPayPeriod = opens(TREND, "By pay period", async () => {
  await inWindow("Where it went Spending by pay period", "To savings");
  if (window.matchMedia("(min-width: 640px)").matches) {
    await inWindow("6 pay periods", "13 pay periods", "Months", "↓€234");
    await press(dialog(), "6 pay periods");
    await waitFor(() => expect(windowText()).not.toContain("Aug"));
    await press(dialog(), "Months");
    await inWindow("€2,152");
  } else await inWindow("€57 left of €428", "€959 spent so far.");
});

/** The same on a phone: one pay period with arrows. */
export const ByPayPeriodPhone = {
  ...opens(TREND, "By pay period", async () => {
    await inWindow(
      "This pay period, 18 days to payday",
      "€959 spent so far. Shopping and Eating out are €44 over usual together.",
      "Groceries €371.40 €57 left of €428",
      "Rent €0.00 €845 on 7 Mar",
      "To savings Not counted as spent €1,000",
    );
    const [back] = deepAll(dialog(), "button[aria-label='Earlier pay period']");
    back.focus();
    back.click();
    await inWindow("Last pay period", "€194 less", "€1,526 spent.");
    expect(back.getRootNode().activeElement).toBe(back);
  }),
  globals: { viewport: { value: "mobile1" } },
};
