/* The finance pages on a phone and a wide screen, in both languages: the
 * spacing, the edges and the sizes (src/layout-check.js). */
import { expect, waitFor } from "storybook/test";

import { NAV, renderPage } from "../../src/finance-pages.js";
import { dayBudget, householdHass } from "../../src/household.js";
import { clearsMenu, tidy } from "../../src/layout-check.js";
import { deepAll, deepText } from "../../src/shows.js";

const size = (width, height) => ({
  name: `${width} px`,
  styles: { width: `${width}px`, height: `${height}px` },
});

export default {
  title: "Pages/Finance layout",
  parameters: {
    layout: "fullscreen",
    viewport: {
      options: {
        narrow: size(320, 844),
        phone: size(390, 844),
        desktop: size(1920, 1080),
      },
    },
  },
};

const check = (page, viewport, language) => ({
  render: () => renderPage(page),
  globals: { viewport: { value: viewport }, language },
  play: tidy,
});

export const TodayPhone = check("today", "phone", "en");
export const TodayPhoneDutch = check("today", "phone", "nl");
export const TodayDesktop = check("today", "desktop", "en");
export const TodayDesktopDutch = check("today", "desktop", "nl");

export const PlanPhone = check("plan", "phone", "en");
export const PlanPhoneDutch = check("plan", "phone", "nl");

const besideEachOther = {
  play: async (ctx) => {
    await tidy(ctx);
    const [move, pace] = ["fibbers-move-next", "fibbers-day-pace"].map((tag) =>
      deepAll(ctx.canvasElement, tag)[0].getBoundingClientRect(),
    );
    await expect([move.top, move.height, move.width]).toEqual([
      pace.top,
      pace.height,
      pace.width,
    ]);
    await expect(move.right).toBeLessThan(pace.left);
  },
};
export const PlanDesktop = {
  ...check("plan", "desktop", "en"),
  ...besideEachOther,
};
export const PlanDesktopDutch = {
  ...check("plan", "desktop", "nl"),
  ...besideEachOther,
};
export const PlanNarrowest = check("plan", "narrow", "en");
export const PlanNarrowestDutch = check("plan", "narrow", "nl");
export const PlanPhoneLight = {
  ...check("plan", "phone", "en"),
  globals: { viewport: { value: "phone" }, theme: "light" },
};

const NEW_CARDS = ["savings-circle", "move-next", "day-pace", "plan-links"];

/**
 * The page is put in place here, to see it from its first layout on: a resize
 * observer is told before the first paint and at every change after it.
 */
const doesNotJump = (viewport) => ({
  render: () => document.createElement("div"),
  globals: { viewport: { value: viewport }, language: "en" },
  play: async ({ canvasElement }) => {
    const page = document.documentElement;
    const seen = new Map();
    const observer = new ResizeObserver((entries) =>
      entries.forEach(({ target }) => {
        const { height, right } = target.getBoundingClientRect();
        const outside = deepAll(target, "svg, span, button").some(
          (el) => el.getBoundingClientRect().right > right,
        );
        const found = seen.get(target.localName) ?? [];
        seen.set(target.localName, [
          ...found,
          { height, outside, sideways: page.scrollWidth > page.clientWidth },
        ]);
      }),
    );
    canvasElement.firstElementChild.append(renderPage("plan"));
    const cards = NEW_CARDS.map(
      (name) => deepAll(canvasElement, `fibbers-${name}`)[0],
    );
    cards.forEach((card) => observer.observe(card));
    await waitFor(() => expect(seen.size).toBe(NEW_CARDS.length));
    // New data draws every card again, with all that it knows by then.
    await Promise.all(
      cards.map((card) => {
        card.hass = { ...card.hass };
        card.requestUpdate();
        return card.updateComplete;
      }),
    );
    await document.fonts.ready;
    const after = cards.map((card) => card.getBoundingClientRect().height);
    observer.disconnect();
    cards.forEach((card, i) => {
      expect(after[i]).toBeGreaterThan(50);
      seen.get(card.localName).forEach((moment) =>
        expect({ card: card.localName, ...moment }).toEqual({
          card: card.localName,
          height: after[i],
          outside: false,
          sideways: false,
        }),
      );
    });
    await tidy({ canvasElement });
  },
});
export const PlanDoesNotJumpNarrowest = doesNotJump("narrow");
export const PlanDoesNotJumpPhone = doesNotJump("phone");
export const PlanDoesNotJumpDesktop = doesNotJump("desktop");

/** The day budget is the lower one: Plan and Today say the same amount. */
export const SameAmountAsToday = {
  render: () => {
    const both = document.createElement("div");
    both.append(renderPage("plan"), renderPage("today"));
    return both;
  },
  globals: { viewport: { value: "phone" }, language: "en" },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const [pace] = deepAll(canvasElement, "fibbers-day-pace");
      const [today] = deepAll(canvasElement, "fibbers-today");
      expect(deepText(pace)).toContain("Spend €42 a day");
      expect(deepText(today)).toContain("€42");
    });
  },
};

export const PastPhone = check("past", "phone", "en");
export const PastPhoneDutch = check("past", "phone", "nl");
export const PastDesktop = check("past", "desktop", "en");
export const PastDesktopDutch = check("past", "desktop", "nl");

export const AccountsPhone = check("accounts", "phone", "en");
export const AccountsPhoneDutch = check("accounts", "phone", "nl");
export const AccountsDesktop = check("accounts", "desktop", "en");
export const AccountsDesktopDutch = check("accounts", "desktop", "nl");

/** Scrolled to the end, the menu leaves the last card alone. */
export const EndOfPage = {
  render: () => renderPage("accounts", { extra: [[3, [NAV]]] }),
  globals: { viewport: { value: "phone" } },
  play: clearsMenu,
};

const DAY_BUDGET = "sensor.household_day_budget";

/** Until payday with weeks to go: each hint stays on its line on a desktop. */
const longPeriod = (language) => ({
  render: () => {
    const [state, attributes] = dayBudget();
    const flow = { ...attributes.period_flow, days: 28 };
    return renderPage("today", {
      hass: householdHass({
        [DAY_BUDGET]: [state, { ...attributes, period_flow: flow }],
      }),
    });
  },
  globals: { viewport: { value: "desktop" }, language },
  play: async ({ canvasElement }) => {
    const hints = await waitFor(() => {
      const [flow] = deepAll(canvasElement, "fibbers-money-flow");
      const found = [...flow.shadowRoot.querySelectorAll("li .text-ink2")];
      expect(found).toHaveLength(3);
      return found;
    });
    const lines = (el) => {
      const text = document.createRange();
      text.selectNodeContents(el);
      return new Set([...text.getClientRects()].map((b) => b.top)).size;
    };
    await expect(hints.map(lines)).toEqual([1, 1, 1]);
  },
});

export const LongPeriod = longPeriod("en");
export const LongPeriodDutch = longPeriod("nl");
