import { householdHass } from "../../src/household.js";
import { shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/What If",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What if we spend more or less? A slider over a few daily amounts; Fibbers Bridge's `bank_budget` says where the savings end on the goal date for each. It starts on the most that still reaches the goal. Admin only, as the bridge's command is. Invented household.",
      },
    },
  },
};

const WHAT_IF = { type: "custom:fibbers-what-if" };

// Each story asks other amounts, so none answers from another's cache.
const withSocket = (amounts, send) => {
  const hass = householdHass();
  return [
    { ...WHAT_IF, per_day: amounts },
    { ...hass, connection: { ...hass.connection, sendMessagePromise: send } },
  ];
};

/** Filled: the slider, the savings on the goal date and the verdict. */
export const Filled = story(WHAT_IF, {
  hass: householdHass(),
  play: shows(
    "What if we spend more or less?",
    "Spending per day from today:",
    "Savings on",
    "the goal",
  ),
});

const [loadingConfig, loadingHass] = withSocket(
  [11, 22],
  () => new Promise(() => {}),
);

/** Loading: the bridge has not answered yet. */
export const Loading = story(loadingConfig, {
  hass: loadingHass,
  play: shows("Loading…"),
});

const [adminConfig, adminHass] = withSocket([12, 24], () =>
  // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
  Promise.reject({ code: "unauthorized", message: "Unauthorized" }),
);

/** Not an admin: the bridge refuses, and the card says why. */
export const AdminOnly = story(adminConfig, {
  hass: adminHass,
  play: shows("Only a Home Assistant admin can see this."),
});

const [emptyConfig, emptyHass] = withSocket([13, 26], () =>
  Promise.resolve({ period: null, goal: null, what_if: [] }),
);

/** Empty: no savings goal, so nothing to measure against. */
export const Empty = story(emptyConfig, {
  hass: emptyHass,
  play: shows("No savings goal is set yet."),
});

/** Error: without Fibbers Bridge. */
export const Error = story(WHAT_IF, {
  hass: { ...householdHass(), services: {} },
  play: shows("This card needs Fibbers Bridge", "Try again"),
});
