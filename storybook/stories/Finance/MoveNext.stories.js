import { expect, waitFor } from "storybook/test";

import { householdHass, NEXT_MOVES, setAside } from "../../src/household.js";
import { deepAll, deepText, fits, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Move Next",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "What to move next, when and where: to savings, or to an account that can't pay its fixed costs until payday. Needs Fibbers Bridge 0.14. Invented household.",
      },
    },
  },
};

const MOVE = { type: "custom:fibbers-move-next" };
const ID = "sensor.household_savings";
const SAVINGS = householdHass().states[ID];
const withMoves = (moves, state = SAVINGS.state) =>
  householdHass({ [ID]: [state, { ...SAVINGS.attributes, moves }] });

const [first, joint, ...later] = NEXT_MOVES;
const robin = { ...joint, date: "2031-03-03", amount: 20, account: "Robin" };

/** Filled: savings next, then the joint account that runs short. */
export const Filled = story(MOVE, {
  hass: householdHass(),
  width: 360,
  play: async (ctx) => {
    await fits(
      "Move this next",
      "7 Mar €350 to Savings",
      "16 Mar €10 to Joint for bills",
      "21 Mar €600 to Savings",
      "21 Apr €600 to Savings",
    )(ctx);
    expect(deepAll(ctx.canvasElement, "ol")).toHaveLength(1);
    expect(deepAll(ctx.canvasElement, "li")).toHaveLength(4);
  },
});

/** Only savings. */
export const OnlySavings = story(MOVE, {
  hass: withMoves([first, ...later]),
  width: 360,
  play: async ({ canvasElement }) => {
    await shows("€350 to Savings")({ canvasElement });
    expect(deepText(canvasElement)).not.toContain("for bills");
  },
});

/** An account that is short today. */
export const ShortToday = story(MOVE, {
  hass: withMoves([robin, first, joint, later[0]]),
  width: 360,
  play: fits("Today €20 to Robin for bills", "7 Mar €350 to Savings"),
});

/** Two accounts short, the second tomorrow. */
export const TwoShort = story(MOVE, {
  hass: withMoves([robin, { ...joint, date: "2031-03-04" }, first]),
  width: 320,
  play: fits("Today €20 to Robin", "Tomorrow €10 to Joint for bills"),
});

/** A long name and a large amount on the narrowest phone. */
export const Long = story(MOVE, {
  hass: withMoves(
    [robin, joint].map((m) => ({
      ...m,
      amount: 12340,
      account: "The joint account of the whole household",
    })),
  ),
  width: 320,
  play: fits("€12,340"),
});

/** No savings balance is known, and an account runs short. */
export const WithoutSavings = story(MOVE, {
  hass: withMoves([joint], "unknown"),
  width: 360,
  play: shows("€10 to Joint for bills"),
});

/** Dutch, on the narrowest phone. */
export const Dutch = {
  ...story(MOVE, {
    hass: withMoves([robin, first, joint]),
    width: 320,
    play: fits("Zet dit over", "Vandaag € 20 naar Robin voor lasten", "Sparen"),
  }),
  globals: { language: "nl" },
};

/** Light, with both colours. */
export const Light = {
  ...story(MOVE, { hass: withMoves([robin, first, joint]), width: 360 }),
  globals: { theme: "light" },
};

/** Nothing to move. */
export const Nothing = story(MOVE, {
  hass: withMoves([]),
  play: shows("Nothing to move right now."),
});

/** A bridge before 0.14 has no moves. */
export const OlderBridge = story(MOVE, {
  hass: withMoves(undefined),
  play: shows("Nothing to move right now."),
});

/** Loading. */
export const Loading = story(MOVE, {
  hass: householdHass({ [ID]: ["unknown", {}] }),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(deepText(canvasElement)).toContain("Loading…"));
  },
});

/** Error. */
export const Error = story(MOVE, {
  hass: householdHass({ [ID]: ["unavailable", {}] }),
  play: shows("Try again"),
});

// ---- back from the account set aside for the rent ----------------------------

/** The rent is ready in Buffer: blue, as nothing runs short; the bills after it do. */
export const FromBuffer = story(MOVE, {
  hass: householdHass(setAside("all")),
  width: 360,
  play: async (ctx) => {
    await fits(
      "6 Mar €845 to Joint from Buffer",
      "7 Mar €350 to Savings",
      "16 Mar €10 to Joint for bills",
    )(ctx);
    const [back, , short] = deepAll(ctx.canvasElement, "li");
    expect(back.className).toContain("border-blue");
    expect(deepAll(short, ".text-amber").length).toBeGreaterThan(0);
  },
});

/** A part of the rent. */
export const FromBufferPart = story(MOVE, {
  hass: householdHass(setAside("part")),
  width: 360,
  play: fits("€500 to Joint from Buffer"),
});

/** More than the rent, and the joint account runs short on the same day. */
export const FromBufferAndShort = story(MOVE, {
  hass: householdHass(setAside("more")),
  width: 320,
  play: fits(
    "6 Mar €845 to Joint from Buffer",
    "6 Mar €160 to Joint for bills",
  ),
});

export const FromBufferDutch = {
  ...story(MOVE, {
    hass: householdHass(setAside("all")),
    width: 320,
    play: fits("€ 845 naar Joint van Buffer", "voor lasten"),
  }),
  globals: { language: "nl" },
};

export const FromBufferLight = {
  ...story(MOVE, { hass: householdHass(setAside("more")), width: 360 }),
  globals: { theme: "light" },
};
