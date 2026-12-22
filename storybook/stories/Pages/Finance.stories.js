/* The four finance pages as the README lays them out, with an invented
 * household. The cards and windows have their own stories. */
import { ACCOUNTS, householdHass } from "../../src/household.js";
import "../../src/finance-page.css";
import { renderCard } from "../../src/story.js";

export default {
  title: "Pages/Finance",
  parameters: { layout: "fullscreen" },
};

const card = (type, config = {}) => ({
  type: `custom:fibbers-${type}`,
  ...config,
});

const element = (cls, children) => {
  const el = document.createElement("div");
  el.className = cls;
  el.append(...children);
  return el;
};

/** A page of `[column span, cards]` sections. */
const page = (sections) => ({
  render: () => {
    const hass = householdHass();
    return element("page", [
      element(
        "cols",
        sections.map(([span, cards]) => {
          const section = element(
            "sec",
            cards.map((c) => renderCard(c, hass)),
          );
          section.style.setProperty("--span", span);
          return section;
        }),
      ),
    ]);
  },
});

const title = (name) => card("finance-title", { page: name });
const toPlan = { action: "navigate", navigation_path: "/finance/plan" };

/** What can be spent, how it goes, and the days until payday. */
export const Today = page([
  [3, [title("today")]],
  [1, [card("today"), card("insights")]],
  [
    2,
    [
      card("week"),
      card("money-flow"),
      card("goal", { variant: "compact", tap_action: toPlan }),
    ],
  ],
]);

/** The goal, the transfers to it, and what is still to come. */
export const Plan = page([
  [3, [title("plan"), card("goal", { variant: "full" })]],
  [2, [card("transfer-plan")]],
  [1, [card("period-math"), card("what-if")]],
  [2, [card("bills")]],
  [1, [card("income")]],
]);

/** Month by month: what came in, was spent and was saved. */
export const Past = page([
  [3, [title("past"), card("month-strip"), card("month-summary")]],
  [1, [card("standouts")]],
  [2, [card("category-list")]],
]);

/** The balances, the latest payments, open questions and the banks. */
export const Accounts = page([
  [3, [title("accounts"), card("accounts", { accounts: ACCOUNTS })]],
  [2, [card("transactions", { accounts: ACCOUNTS })]],
  [1, [card("questions"), card("bank-status", { accounts: ACCOUNTS })]],
]);
