import { expect, userEvent, waitFor } from "storybook/test";

import {
  ACCOUNTS,
  answering,
  householdHass,
  sync,
} from "../../src/household.js";
import { moneyFlow, pastHass } from "../../src/past-household.js";
import {
  arrowBack,
  closeDialog,
  deepAll,
  deepText,
  press,
  shows,
} from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Window",
  tags: ["autodocs"],
  parameters: {
    viewport: {
      options: {
        phone: { name: "Phone", styles: { width: "360px", height: "740px" } },
      },
    },
    docs: {
      description: {
        component:
          "The window every finance card opens its details in: a dialog named by its title, that keeps the focus, closes with Escape and gives the focus back to the button that opened it. The bar at the bottom stays in view and never covers the last row. Invented household.",
      },
    },
  },
  globals: { viewport: { value: "phone" } },
  beforeEach: () => closeDialog,
};

const CARD = { type: "custom:fibbers-accounts", accounts: ACCOUNTS };

const inWindow = (selector) =>
  deepAll(document.querySelector("fibbers-window"), selector);

const focused = () => {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
};

/** Open the payments of an account with its button, and give both. */
const openPayments = async (ctx, account) => {
  let button;
  await waitFor(() => {
    button = deepAll(ctx.canvasElement, "button").find((b) =>
      b.textContent.includes(account),
    );
    expect(button).toBeTruthy();
  });
  button.focus();
  button.click();
  await waitFor(() => expect(inWindow("section").length).toBeGreaterThan(0));
  return { button, dialog: inWindow("[role=dialog]")[0] };
};

/** The title names the dialog, and the focus moves into it and stays. */
export const KeepsFocus = story(CARD, {
  hass: householdHass(),
  play: async (ctx) => {
    const { button, dialog } = await openPayments(ctx, "Robin");
    await expect(dialog).toHaveAccessibleName("Robin: €470.44");
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(focused()).toBe(dialog);
    button.focus();
    await expect(focused()).toBe(dialog);
  },
});

/** Escape closes it; the focus goes back to the button. */
export const Escape = story(CARD, {
  hass: householdHass(),
  play: async (ctx) => {
    const { button, dialog } = await openPayments(ctx, "Robin");
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    await waitFor(() =>
      expect(document.querySelector("fibbers-window")).not.toBeVisible(),
    );
    await expect(focused()).toBe(button);
  },
});

/** A new state on the page reaches the window, also without the menu bar. */
export const NewStates = story(CARD, {
  hass: householdHass(),
  play: async (ctx) => {
    await openPayments(ctx, "Robin");
    const [card] = deepAll(ctx.canvasElement, "fibbers-accounts");
    const [body] = inWindow("fibbers-finance-payments");
    const hass = { ...card.hass, states: { ...card.hass.states } };
    card.hass = hass;
    await waitFor(() => expect(body.hass).toBe(hass));
  },
});

const manyPayments = householdHass(
  { "sensor.examplebank_sam_last_sync": sync("Sam", 2, 1) },
  {
    send: answering({
      transactions: (_, { transactions: [first] }) => ({
        transactions: Array.from({ length: 100 }, (_tx, i) => ({
          ...first,
          id: `large-${i}`,
          title: "The Furniture Shop at the End of the Street",
          category_label: "Things for the house and the garden",
          amount: -12345.67,
          kind: "expense",
          account: "The joint account of the whole household",
        })),
        has_more: false,
      }),
    }),
  },
);

/** A hundred long rows on a phone: the last one ends above the bar. */
export const LongList = story(CARD, {
  hass: manyPayments,
  play: async (ctx) => {
    await openPayments(ctx, "Robin");
    const [body] = inWindow(".content");
    const [bar] = inWindow(".sticky");
    await expect(body.scrollWidth).toBe(body.clientWidth);
    await expect(bar.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      window.innerHeight,
    );
    const bottom = (row) => row.getBoundingClientRect().bottom;
    const barTop = () => bar.getBoundingClientRect().top;
    const payments = inWindow("section button");
    body.scrollTo(0, body.scrollHeight);
    await expect(bottom(payments.at(-1))).toBeLessThanOrEqual(barTop());
    // Nor does it cover a row the keyboard moves to on the way there.
    body.scrollTo(0, 0);
    const covered = payments.filter((row) => {
      row.focus();
      return bottom(row) > barTop();
    });
    await expect(covered).toHaveLength(0);
    for (const shown of [50, 75, 100]) {
      await press(document.body, "Load 25 more");

      await waitFor(() =>
        expect(inWindow("section button")).toHaveLength(shown),
      );
    }
    await expect(inWindow(".sticky")).toHaveLength(0);
    await shows("−€12,345.67")({ canvasElement: document.body });
  },
});

/** The bar closes off the bottom, the title stands above the content. */
export const Edges = story(CARD, {
  hass: manyPayments,
  play: async (ctx) => {
    const { dialog } = await openPayments(ctx, "Robin");
    const [body] = inWindow(".content");
    const [bar] = inWindow(".sticky");
    const box = (el) => el.getBoundingClientRect();
    // No strip of the next row under the bar.
    await expect(box(bar).bottom).toBeGreaterThanOrEqual(
      box(body).bottom - 0.5,
    );

    const [title] = inWindow(".head h2");
    const [heading] = inWindow("section h3");
    await expect(box(title).left).toBe(box(heading).left);

    const [close] = inWindow(".head button");
    await expect([box(close).width, box(close).height]).toEqual([44, 44]);

    // The focus is on the dialog, without a ring around the whole window.
    await userEvent.keyboard("{Shift}");
    dialog.focus();
    await expect(getComputedStyle(dialog).outlineStyle).toBe("none");
    close.focus();
    await expect(getComputedStyle(close).outlineStyle).toBe("solid");
  },
});

const title = () => deepText(inWindow("h2")[0]).trim();
const steps = () => window.history.state?.fibWindow ?? 0;
const pressEscape = () => userEvent.keyboard("{Escape}");

/** Scroll down, open the row `text` and give what the level looks like when it's back. */
const deeper = async (selector, text, scroll = 0) => {
  let button;
  await waitFor(() => {
    button = inWindow(selector).find((b) => deepText(b).includes(text));
    expect(button).toBeTruthy();
  });
  const [list] = inWindow(".content");
  list.scrollTop = scroll;
  const was = { title: title(), place: list.scrollTop, step: steps() };
  button.focus({ preventScroll: true });
  button.click();
  // The payments of a category have the title of the category.
  await waitFor(() => expect(steps()).toBe(was.step + 1));
  await waitFor(() => expect(focused()).toBe(inWindow("[role=dialog]").at(-1)));
  return async () => {
    await waitFor(() => {
      expect(title()).toBe(was.title);
      expect(steps()).toBe(was.step);
    });
    await waitFor(() => expect(focused()).toBe(button));
    await expect(list.scrollTop).toBe(was.place);
  };
};

/** The payments of one category, as the bridge gives them. */
const ofCategory = ({ category }) => ({
  transactions: moneyFlow()({ flow: "out", limit: 500 })
    .transactions.filter((tx) => tx.category === category)
    .map((tx) => ({ ...tx, booked: tx.date })),
  has_more: false,
});

/** A category, its payments, one of them: three deep, and the same way up again. */
export const ThreeDeep = story(
  { type: "custom:fibbers-category-trend" },
  {
    hass: pastHass(undefined, {}, { bank_transactions: ofCategory }),
    play: async ({ canvasElement }) => {
      const page = [window.location.href, window.history.state];
      const ways = [() => window.history.back(), arrowBack, pressEscape];
      for (const goBack of ways) {
        await press(canvasElement, "Eating out");
        await waitFor(() => expect(inWindow("h2")).toHaveLength(1));
        const category = await deeper("button", "Show these payments", 120);
        const payments = await deeper("section button", "Taco Stand", 60);
        await expect(title()).toContain("Taco Stand");
        await expect(steps()).toBe(3);

        goBack();
        await payments();
        const again = await deeper("section button", "Noodle Bar", 30);
        goBack();
        await again();
        goBack();
        await category();
        // The first level has no arrow.
        if (goBack === arrowBack) inWindow(".close")[0].click();
        else goBack();
        await waitFor(() =>
          expect(document.querySelector("fibbers-window").open).toBe(false),
        );
        await waitFor(() =>
          expect([window.location.href, window.history.state]).toEqual(page),
        );
      }

      // The close button closes all three.
      await press(canvasElement, "Eating out");
      await deeper("button", "Show these payments");
      await deeper("section button", "Taco Stand");
      inWindow(".close")[0].click();
      await waitFor(() =>
        expect([window.location.href, window.history.state]).toEqual(page),
      );
    },
  },
);

/** A bridge that remembers the category of a payment. */
const remembering = () => {
  const changed = {};
  return householdHass(
    { "sensor.examplebank_sam_last_sync": sync("Sam", 2, 7) },
    {
      send: answering({
        set_category: ({ transaction_id: id, category }) => {
          changed[id] = category;
          return { id, category };
        },
        bank_transactions: (_, usual) => ({
          ...usual,
          transactions: usual.transactions.map((tx) =>
            changed[tx.id]
              ? { ...tx, category: changed[tx.id], category_label: "Hobbies" }
              : tx,
          ),
        }),
      }),
    },
  );
};

/** What was searched stays, and a saved category is in the list on the way back. */
export const SavedInTheList = story(
  { type: "custom:fibbers-today" },
  {
    hass: remembering(),
    play: async ({ canvasElement }) => {
      await press(canvasElement, "Why this amount?");
      await waitFor(() => expect(inWindow("h2")).toHaveLength(1));
      await deeper("button", "Already spent", 40);
      const list = title();
      await waitFor(() => expect(inWindow("input")[0]).toBeTruthy());
      await userEvent.type(inWindow("input")[0], "noodle");
      const rows = () => inWindow("section button").map((b) => deepText(b));
      await waitFor(() => {
        expect(rows().length).toBeGreaterThan(0);
        expect(rows().every((r) => r.includes("Noodle Bar"))).toBe(true);
      });
      const count = rows().length;
      await deeper("section button", "Noodle Bar");
      await press(document.body, "Hobbies");
      await press(document.body, "Save");
      await waitFor(() => expect(title()).toBe(list));
      await waitFor(() =>
        expect(rows().filter((r) => r.includes("Hobbies"))).toHaveLength(1),
      );
      await expect(rows()).toHaveLength(count);
      await expect(inWindow("input")[0].value).toBe("noodle");
      await expect(steps()).toBe(2);
    },
  },
);

/** An amount that was filled in stays when something opens on top of it. */
const keeps = (config, button, amount) =>
  story(config, {
    hass: householdHass(),
    play: async ({ canvasElement }) => {
      await press(canvasElement, button);
      await waitFor(() => {
        expect(inWindow("input")[0]).toBeTruthy();
        expect(document.activeElement.localName).toBe("fibbers-window");
      });
      const [field] = inWindow("input");
      field.value = amount;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      const was = title();
      document.querySelector("fibbers-window").show({
        heading: "On top",
        content: "",
      });
      await waitFor(() => expect(title()).toBe("On top"));
      arrowBack();
      await waitFor(() => expect(title()).toBe(was));
      await expect(inWindow("input")[0]).toBe(field);
      await expect(field.value).toContain(amount);
    },
  });
export const KeepsTheAmount = keeps(
  { type: "custom:fibbers-today" },
  "Calculate a spend",
  "60",
);
export const KeepsTheSaving = keeps(
  { type: "custom:fibbers-transfer-plan" },
  "Change amount",
  "321",
);
