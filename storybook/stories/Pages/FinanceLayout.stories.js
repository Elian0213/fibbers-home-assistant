/* The finance pages on a phone and a wide screen, in both languages: the
 * spacing, the edges and the sizes (src/layout-check.js). */
import { expect, waitFor } from "storybook/test";

import { NAV, renderPage } from "../../src/finance-pages.js";
import { dayBudget, householdHass } from "../../src/household.js";
import { clearsMenu, tidy } from "../../src/layout-check.js";
import { deepAll } from "../../src/shows.js";

const size = (width, height) => ({
  name: `${width} px`,
  styles: { width: `${width}px`, height: `${height}px` },
});

export default {
  title: "Pages/Finance layout",
  parameters: {
    layout: "fullscreen",
    viewport: {
      options: { phone: size(390, 844), desktop: size(1920, 1080) },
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
export const PlanDesktop = check("plan", "desktop", "en");
export const PlanDesktopDutch = check("plan", "desktop", "nl");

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
