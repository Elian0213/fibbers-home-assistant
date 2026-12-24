/* The four finance pages as the README lays them out, in a stand-in for Home
 * Assistant's sections view, with the invented household. */
import { ACCOUNTS, householdHass } from "./household.js";
import css from "./finance-page.css?inline";
import { pastHass } from "./past-household.js";
import { renderCard } from "./story.js";

const card = (type, config = {}) => ({
  type: `custom:fibbers-${type}`,
  ...config,
});

const title = (page) => card("finance-title", { page });
const goTo = (page) => ({
  action: "navigate",
  navigation_path: `/dashboard-finance/${page}`,
});

// Half of a section of two columns, all of one.
const HALF = { grid_options: { columns: 12 } };

/** The pages that don't have three columns. */
const COLUMNS = { plan: 2, past: 2 };

/** Per page its sections: `[column span, cards]`. */
export const PAGES = {
  today: [
    [3, [title("today")]],
    [
      1,
      [
        card("today", { tap_action: goTo("accounts") }),
        card("insights", { tap_action: goTo("accounts") }),
      ],
    ],
    [
      2,
      [
        card("week"),
        card("money-flow"),
        card("goal", { variant: "compact", tap_action: goTo("plan") }),
      ],
    ],
  ],
  plan: [
    [
      2,
      [
        title("plan"),
        card("savings-circle"),
        card("move-next", HALF),
        card("day-pace", HALF),
        card("plan-links"),
      ],
    ],
  ],
  past: [
    [
      2,
      [
        title("past"),
        card("period"),
        card("savings-growth"),
        card("category-trend"),
      ],
    ],
  ],
  accounts: [
    [3, [title("accounts"), card("accounts", { accounts: ACCOUNTS })]],
    [2, [card("transactions", { accounts: ACCOUNTS })]],
    [1, [card("questions"), card("bank-status", { accounts: ACCOUNTS })]],
  ],
};

const element = (tag, cls, children) => {
  const el = document.createElement(tag);
  el.className = cls;
  el.append(...children);
  return el;
};

/** The menu every page has. */
export const NAV = card("nav", {
  tabs: [
    ["Today", "sun"],
    ["Plan", "wallet-money"],
    ["Past", "calendar"],
    ["Accounts", "card"],
    ["Home", "home-2"],
  ].map(([name, icon]) => ({
    name,
    icon: `solar:${icon}-bold-duotone`,
    path: `/dashboard-finance/${name.toLowerCase()}`,
  })),
});

/** One page, ready to show; `extra` are sections below it. */
export function renderPage(
  name,
  { hass = name === "past" ? pastHass() : householdHass(), extra = [] } = {},
) {
  const sections = [...PAGES[name], ...extra].map(([span, cards]) => {
    const section = element(
      "div",
      "section",
      cards.map((c) => {
        const el = renderCard(c, hass);
        el.classList.toggle("half", c.grid_options?.columns === 12);
        return el;
      }),
    );
    section.style.setProperty("--span", span);
    return section;
  });
  // Home Assistant's shell: the cards sit in the shadow root of hui-root.
  const root = document.createElement("hui-root");
  root.style.setProperty("--columns", COLUMNS[name] ?? 3);
  const style = document.createElement("style");
  style.textContent = css;
  const view = element("div", "", [
    element("hui-sections-view", "", [element("div", "sections", sections)]),
  ]);
  view.id = "view";
  root.attachShadow({ mode: "open" }).append(style, view);
  return root;
}
