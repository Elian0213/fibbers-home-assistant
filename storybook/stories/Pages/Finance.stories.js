import { renderPage } from "../../src/finance-pages.js";

export default {
  title: "Pages/Finance",
  parameters: { layout: "fullscreen" },
};

/** What can be spent, how it goes, and the days until payday. */
export const Today = { render: () => renderPage("today") };

/** The goal, what to move and what to spend a day. */
export const Plan = { render: () => renderPage("plan") };

/** Month by month: what came in, was spent and was saved. */
export const Past = { render: () => renderPage("past") };

/** The balances, the latest payments, open questions and the banks. */
export const Accounts = { render: () => renderPage("accounts") };
