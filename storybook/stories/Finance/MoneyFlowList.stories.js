import { expect, waitFor } from "storybook/test";
import { householdHass, never, refused } from "../../src/household.js";
import { flowHass, moneyFlow, pastHass } from "../../src/past-household.js";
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
  title: "Cards/Finance/Money Flow List",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What came in, went out and was moved between accounts since payday. `flow: all` has the three totals as buttons, `in`, `out` and `moved` are one list each. A tap on a row opens it in place. Invented household.",
      },
    },
  },
};

const LIST = { type: "custom:fibbers-money-flow-list", flow: "all" };
const text = (el) => deepText(el).replace(/\s+/g, " ").trim();
const rows = (el) => deepAll(el, "li[data-id]");
const row = (el, name) => rows(el).find((r) => text(r).includes(name));
const unfold = (r) => r.querySelector("button[aria-expanded]");

/** All three; it opens on Out. */
export const All = story(LIST, {
  hass: pastHass(),
  play: async (ctx) => {
    await shows("Since 21 Feb", "In +€3,794", "Out −€959", "Moved €1,200")(ctx);
    expect(rows(ctx.canvasElement)).toHaveLength(15);
    expect(text(rows(ctx.canvasElement)[0])).toBe(
      "2 Mar Noodle Bar −€31.20 Card payment Eating out Sam, 21:01",
    );
    await shows("Show more")(ctx);
  },
});

/** What came in. */
export const In = story(
  { ...LIST, flow: "in" },
  {
    hass: pastHass(),
    play: async (ctx) => {
      await shows("Money in since 21 Feb", "+€3,794")(ctx);
      expect(rows(ctx.canvasElement).map(text)).toEqual([
        "28 Feb Northwind Ltd +€1,960.00 Salary February Salary Robin, 08:12",
        "26 Feb Riverside Thrift +€36.50 old bike lamp, thanks! Extra income Joint, 20:33",
        "21 Feb Harbor Café +€1,710.00 Salary February Salary Sam, 09:05",
        "21 Feb Tax Office +€87.00 Care allowance March Allowance Sam",
      ]);
    },
  },
);

/** What went out, as wide as a column on a desktop. */
export const Out = story(
  { ...LIST, flow: "out" },
  {
    hass: pastHass(),
    parameters: { frameWidth: "530px" },
    play: shows("Money out since 21 Feb", "−€959", "Meter service March"),
  },
);

/** What was moved: no sign, and blue for savings. */
export const Moved = story(
  { ...LIST, flow: "moved" },
  {
    hass: pastHass(),
    play: async (ctx) => {
      await shows("Moved between accounts since 21 Feb", "€1,200")(ctx);
      expect(rows(ctx.canvasElement).map(text)).toEqual([
        "27 Feb Robin to Joint €200.00 for the groceries Transfer 09:30",
        "26 Feb To savings €1,000.00 Trip pot, monthly transfer Savings Joint, 09:14",
      ]);
    },
  },
);

/** The buttons choose the list; the one that is open is marked. */
export const PicksIn = story(LIST, {
  hass: pastHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "+€3,794");
    await shows("Harbor Café")(ctx);
    const pressed = deepAll(ctx.canvasElement, "button[aria-pressed=true]");
    expect(pressed.map(text)).toEqual(["In +€3,794"]);
  },
});

/** A second tap closes a row, another row closes the first. */
export const Opened = story(LIST, {
  hass: pastHass(),
  play: async (ctx) => {
    await shows("Gridline Energy")(ctx);
    const el = ctx.canvasElement;
    unfold(row(el, "Fresh Corner")).click();
    await shows("Joint, Sun 2 Mar, 17:42", "Change category")(ctx);
    unfold(row(el, "Gridline Energy")).click();
    await shows("Omschrijving: Meter service March", "Joint, Sat 1 Mar")(ctx);
    expect(
      deepAll(el, "button[aria-expanded=true]").map((b) =>
        text(b).slice(0, 21),
      ),
    ).toEqual(["1 Mar Gridline Energy"]);
    unfold(row(el, "Gridline Energy")).click();
    await waitFor(() =>
      expect(deepAll(el, "button[aria-expanded=true]")).toHaveLength(0),
    );
    unfold(row(el, "Gridline Energy")).click();
  },
});

/** The bridge asks for a category for this shop: not for every "Other". */
export const PickACategory = story(LIST, {
  hass: pastHass(),
  play: async (ctx) => {
    await shows("Corner Kiosk")(ctx);
    const el = ctx.canvasElement;
    expect(deepAll(el, "[data-pick]")).toHaveLength(1);
    await press(row(el, "Corner Kiosk"), "Pick a category");
    await shows(
      "Corner Kiosk",
      "Groceries",
      "Hobbies",
    )({
      canvasElement: document.body,
    });
    await closeDialog();
  },
});

/** Someone who isn't an admin can't change a category. */
export const NotAnAdmin = story(LIST, {
  hass: { ...pastHass(), user: { is_admin: false } },
  play: async (ctx) => {
    await shows("Corner Kiosk")(ctx);
    unfold(row(ctx.canvasElement, "Corner Kiosk")).click();
    await shows("Other", "Sam, Tue 25 Feb, 08:27")(ctx);
    expect(deepAll(ctx.canvasElement, "[data-pick]")).toHaveLength(0);
    expect(text(ctx.canvasElement)).not.toContain("Change category");
  },
});

/** The next 25, and then what was before the period. */
export const ShowMore = story(LIST, {
  hass: pastHass(),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Show more");
    await shows("Older payments")(ctx);
    expect(rows(ctx.canvasElement)).toHaveLength(27);
    await press(ctx.canvasElement, "Older payments");
    await shows("All payments")({ canvasElement: document.body });
    await closeDialog();
  },
});

/** A refund is green in the Out list. */
export const Refund = story(LIST, {
  hass: flowHass((all) => all.filter((r) => r.flow !== "out" || r.amount > 0)),
  play: shows("Gadget Hub +€24.95", "Gridline Energy +€24.00"),
});

const type = async (ctx, value) => {
  await shows("Fresh Corner")(ctx);
  const [field] = deepAll(ctx.canvasElement, "input[type=search]");
  field.value = value;
  field.dispatchEvent(new Event("input"));
};

/** A search goes through the bridge and leaves the totals. */
export const Search = story(LIST, {
  hass: pastHass(),
  play: async (ctx) => {
    await type(ctx, "metro");
    await waitFor(() => expect(rows(ctx.canvasElement)).toHaveLength(3));
    await shows("Out −€959")(ctx);
  },
});

/** A search without a result. */
export const NothingFound = story(LIST, {
  hass: pastHass(),
  play: async (ctx) => {
    await type(ctx, "zeppelin");
    await shows("Nothing found.", "Out −€959")(ctx);
  },
});

const one = (over) => (all) => {
  const found = all.find((r) => r.title === "Fresh Corner");
  return [{ ...found, ...over }];
};

/** Nothing to say about it: no empty line. */
export const NoDetail = story(LIST, {
  hass: flowHass(one({ detail: null, method: null })),
  play: async (ctx) => {
    await shows("Fresh Corner")(ctx);
    expect(text(rows(ctx.canvasElement)[0])).toBe(
      "2 Mar Fresh Corner −€52.10 Groceries Joint, 17:42",
    );
  },
});

/** Small moves of one day are one row. */
export const SmallMoves = story(
  { ...LIST, flow: "moved" },
  {
    hass: flowHass((all) =>
      all
        .filter((r) => r.savings)
        .map((r) => ({ ...r, amount: 1.25, count: 3, detail: "Afronding" })),
    ),
    play: shows("To savings €1.25", "Trip pot, Afronding, 3 times"),
  },
);

/** Money back from someone, and an allowance. */
export const PaidBack = story(
  { ...LIST, flow: "in" },
  {
    hass: flowHass((all) =>
      all
        .filter((r) => r.flow === "in")
        .map((r, i) =>
          i ? r : { ...r, kind: "reimbursement", income: null, title: "Alex" },
        ),
    ),
    play: shows("Alex", "Paid back", "Allowance"),
  },
);

/** Long words and five digits on the narrowest phone. */
export const FiveDigits = story(LIST, {
  hass: flowHass((all) =>
    all.map((r) => ({
      ...r,
      amount: r.amount * 100,
      title: `${r.title} Wholesale`,
      detail: "Invoice for the kitchen, the bathroom and everything in between",
    })),
  ),
  width: 304,
  play: fits("−€3,120.00", "Noodle Bar Wholesale"),
});

/** Nothing yet in this pay period. */
export const Empty = story(LIST, {
  hass: flowHass(() => []),
  play: shows("Nothing yet in this pay period.", "Out €0"),
});

/** Loading. */
export const Loading = story(LIST, {
  hass: householdHass({}, { send: never }),
  play: shows("Loading…"),
});

/** Error: the bridge can't answer. */
export const Error = story(LIST, {
  hass: householdHass({}, { send: refused }),
  play: shows("Unauthorized", "Try again"),
});

/** Error: without Fibbers Bridge. */
export const NoBridge = story(LIST, {
  hass: householdHass({}, { services: {} }),
  play: shows("This card needs Fibbers Bridge", "Try again"),
});

/** An older bridge doesn't know the command. */
export const OlderBridge = story(LIST, {
  hass: pastHass(
    undefined,
    {},
    {
      money_flow: () => {
        // eslint-disable-next-line no-throw-literal -- Home Assistant rejects with a plain object
        throw { code: "unknown_command", message: "Unknown command." };
      },
    },
  ),
  play: shows("Update Fibbers Bridge to see this."),
});

const asked = [];
const counting = () =>
  pastHass(
    undefined,
    {},
    {
      money_flow: (q) => {
        asked.push(q.flow);
        return moneyFlow()(q);
      },
      questions: () => {
        asked.push("questions");
        return { questions: [] };
      },
    },
  );

/**
 * A view can have a section for phones and one for desktops. The cards of the
 * one that doesn't show wait: they draw and ask nothing until they do.
 */
export const WaitsUntilShown = {
  render: () => {
    asked.length = 0;
    const hass = counting();
    const section = (name, ...cards) => {
      const el = document.createElement("div");
      el.className = name;
      el.append(...cards.map((c) => renderCard(c, hass)));
      return el;
    };
    const page = document.createElement("div");
    const questions = { type: "custom:fibbers-questions", count: 4 };
    page.append(
      section("one", LIST),
      section(
        "other",
        { ...LIST, flow: "in" },
        { ...LIST, flow: "moved" },
        questions,
        { type: "custom:fibbers-bank-status" },
      ),
    );
    page.lastChild.style.display = "none";
    return page;
  },
  ...inEnglish(async (ctx) => {
    const { canvasElement } = ctx;
    await shows("Noodle Bar")(ctx);
    const other = canvasElement.querySelector(".other");
    const drawn = () =>
      [...other.children].filter((c) => c.shadowRoot.childElementCount).length;
    expect({ asked, drawn: drawn() }).toEqual({ asked: ["out"], drawn: 0 });
    canvasElement.querySelector(".one").style.display = "none";
    other.style.display = "";
    await shows("Harbor Café", "Robin to Joint", "Bank updates")(ctx);
    expect(drawn()).toBe(4);
    expect(asked.toSorted()).toEqual(["in", "moved", "out", "questions"]);
    // What is hidden again stays as it is, also when a category changes.
    canvasElement.querySelector(".one").style.display = "";
    await shows("Noodle Bar")(ctx);
    expect(asked).toHaveLength(4);
  }),
};

let failed = false;

/** Try again after an error. */
export const TriesAgain = story(LIST, {
  hass: pastHass(
    undefined,
    {},
    {
      money_flow: (q) => {
        if (failed) return moneyFlow()(q);
        failed = true;
        // eslint-disable-next-line no-throw-literal -- Home Assistant rejects with a plain object
        throw { code: "home_assistant_error", message: "Not now" };
      },
    },
  ),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Try again");
    await shows("Noodle Bar")(ctx);
  },
});
