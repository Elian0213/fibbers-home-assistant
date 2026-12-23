import { expect, waitFor } from "storybook/test";

import {
  ACCOUNTS,
  answering,
  dayBudget,
  householdHass,
  sync,
  unbooked,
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
  title: "Cards/Finance/Transactions",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "The newest payments of the bank accounts per day, from the payments each balance sensor carries (the newest 25 per account), with chips for one account, money in or transfers. The search looks in those and, after a pause in the typing, further back at Fibbers Bridge. An admin taps a payment to change its category. Invented household.",
      },
    },
  },
  beforeEach: () => closeDialog,
};

const CARD = { type: "custom:fibbers-transactions", accounts: ACCOUNTS };

/** Type in the search field. */
const searchFor = async (canvasElement, text) => {
  let field;
  await waitFor(() => {
    [field] = deepAll(canvasElement, "input[type=search]");
    expect(field).toBeTruthy();
  });
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true }));
};

// The answers are shared by command: a story with its own needs a bank that
// synced at another moment.
const bridge = (minutes, transactions) =>
  householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, minutes) },
    { send: answering({ transactions }) },
  );

/** Filled: the newest eight of three accounts. */
export const Filled = story(CARD, {
  hass: householdHass(),
  play: shows(
    "Latest payments",
    "Sun 2 Mar Fresh Corner Groceries, Joint −€52.10",
    "Northwind Ltd Income, Robin +€1,960.00",
    "Show all payments",
  ),
});

/** One account's chip. */
export const OneAccount = story(CARD, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Robin");
    await shows("Metro Card Transport, Robin")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("Fresh Corner");
  },
});

const notBooked = (amounts) => {
  const [state, attrs] = dayBudget();
  return householdHass({
    "sensor.household_day_budget": [
      state,
      { ...attrs, unbooked: unbooked(amounts) },
    ],
  });
};

/** Paid and not booked yet: one row on top, per account, that opens nothing. */
export const NotBooked = story(CARD, {
  hass: notBooked({ Joint: 28, Robin: 9 }),
  play: async (ctx) => {
    const { canvasElement } = ctx;
    await shows(
      "Paid, not booked yet Joint €28.00, Robin €9.00 −€37.00 Sun 2 Mar",
    )(ctx);
    const buttons = deepAll(canvasElement, "button").map(deepText);
    await expect(buttons.join()).not.toContain("not booked");
    // One account has its own amount; money in has none.
    await press(canvasElement, "Robin");
    await shows("Paid, not booked yet Robin −€9.00")(ctx);
    await press(canvasElement, "Money in");
    await waitFor(() =>
      expect(deepText(canvasElement)).not.toContain("not booked"),
    );
  },
});

/** Not booked yet in Dutch and light, at 360 px. */
export const NotBookedDutch = {
  ...story(CARD, {
    hass: notBooked({ Joint: 1228, Robin: 9 }),
    width: 360,
    play: fits("Betaald, nog niet geboekt"),
  }),
  globals: { language: "nl", theme: "light" },
};

/** The first three days with bridge 0.10.1 it isn't known: no row for it. */
export const NotKnownYet = story(CARD, {
  hass: (() => {
    const [state, attrs] = dayBudget();
    return householdHass({
      "sensor.household_day_budget": [state, { ...attrs, unbooked: null }],
    });
  })(),
  play: async (ctx) => {
    await shows("Latest payments", "Sun 2 Mar")(ctx);
    await expect(deepText(ctx.canvasElement)).not.toMatch(/not booked|€0/);
  },
});

/** The search finds what is loaded at once, and older payments a moment later. */
export const Search = story(CARD, {
  hass: bridge(1, ({ search, entity_id: id }, { transactions: [first] }) => ({
    transactions:
      search && id.includes("robin")
        ? [{ ...first, id: "old", date: "2030-06-01", title: "Metro Museum" }]
        : [],
    has_more: false,
  })),
  play: async (ctx) => {
    await searchFor(ctx.canvasElement, "metro");
    await shows("Metro Card")(ctx);
    await shows("Sat 1 Jun Metro Museum")(ctx);
  },
});

/** An older bridge can't search: what is loaded stays, without an error. */
export const SearchOlderBridge = story(CARD, {
  hass: bridge(2, () => {
    throw new globalThis.Error("extra keys not allowed @ data['search']");
  }),
  play: async (ctx) => {
    await searchFor(ctx.canvasElement, "noodle");
    // Past the pause in the typing.
    await new Promise((done) => {
      setTimeout(done, 500);
    });
    await shows("Noodle Bar")(ctx);
    const text = deepText(ctx.canvasElement);
    await expect(text).not.toContain("Fresh Corner");
    await expect(text).not.toContain("extra keys");
  },
});

/** Nothing matches the search. */
export const NoMatch = story(CARD, {
  hass: bridge(3, () => ({ transactions: [], has_more: false })),
  play: async (ctx) => {
    await searchFor(ctx.canvasElement, "nowhere");
    await shows("No payments match.", "Show all payments")(ctx);
  },
});

/** Someone who is not an admin sees the payments, not a way to change them. */
export const NotAdmin = story(CARD, {
  hass: { ...householdHass(), user: { name: "Robin", is_admin: false } },
  play: async (ctx) => {
    await shows("Fresh Corner")(ctx);
    await expect(deepAll(ctx.canvasElement, "section button")).toHaveLength(0);
  },
});

/** "Show all payments" opens them for the chosen account. */
export const OpensAll = story(CARD, {
  hass: householdHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Robin");
    await press(ctx.canvasElement, "Show all payments");
    await shows(
      "All payments Robin",
      "Tax Office",
    )({
      canvasElement: document.body,
    });
  },
});

/** An older config (limit 50, a table view) still works. */
export const OlderConfig = story(
  { ...CARD, limit: 50, default_view: "table", title: "Payments" },
  { hass: householdHass(), play: shows("Latest payments") },
);

const large = {
  id: "large",
  date: "2031-03-02",
  time: "10:00",
  amount: -12345.67,
  title: "The Furniture Shop at the End of the Street",
  counterparty: "The Furniture Shop",
  category_label: "Things for the house and the garden",
  kind: "expense",
  account: "The joint account of the whole household",
};

/** Long names and a large amount, at 320 px. */
export const Narrow = story(
  { ...CARD, accounts: [ACCOUNTS[0]] },
  {
    hass: householdHass({
      [ACCOUNTS[0].entity]: ["100", { recent_transactions: [large] }],
    }),
    width: 320,
    play: fits(large.title, "−€12,345.67"),
  },
);

/** Loading: the bank hasn't been read since Home Assistant started. */
export const Loading = story(CARD, {
  hass: householdHass(
    Object.fromEntries(ACCOUNTS.map((a) => [a.entity, ["unknown", {}]])),
  ),
  play: shows("Loading…"),
});

/** Empty: no bank connected. */
export const Empty = story(
  { type: "custom:fibbers-transactions" },
  {
    hass: { ...householdHass(), entities: {} },
    play: shows("No bank accounts found."),
  },
);

/** Error: a named sensor doesn't exist. */
export const Error = story(
  {
    ...CARD,
    accounts: [{ name: "Old", entity: "sensor.examplebank_old_balance" }],
  },
  {
    hass: householdHass(),
    play: shows("sensor.examplebank_old_balance wasn't found"),
  },
);
