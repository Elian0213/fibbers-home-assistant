import { expect, userEvent, waitFor } from "storybook/test";

import {
  ACCOUNTS,
  answering,
  householdHass,
  sync,
} from "../../src/household.js";
import { closeDialog, deepAll, press, shows } from "../../src/shows.js";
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
  deepAll(document.querySelector("#fibbers-sheet"), selector);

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
    await expect(dialog).toHaveAttribute("aria-label", "Robin: €470.44");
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
      expect(document.querySelector("#fibbers-sheet")).not.toBeVisible(),
    );
    await expect(focused()).toBe(button);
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
    const [body] = inWindow(".body");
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
    const [body] = inWindow(".body");
    const [bar] = inWindow(".sticky");
    const box = (el) => el.getBoundingClientRect();
    // No strip of the next row under the bar.
    await expect(box(bar).bottom).toBeGreaterThanOrEqual(
      box(body).bottom - 0.5,
    );

    const [title] = inWindow(".head .text-ink");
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
