import { expect } from "storybook/test";

import {
  ACCOUNTS,
  answering,
  householdHass,
  sync,
} from "../../src/household.js";
import { deepAll, deepText, fits, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Bank Status",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "When each bank connection was last read, whether the last try failed, how many of the day's reads the most used one took, and for an admin a button that reads the bank now (`bank_refresh`). From Fibbers Bridge's last-sync sensors. Invented household.",
      },
    },
  },
};

const STATUS = { type: "custom:fibbers-bank-status", accounts: ACCOUNTS };
const SAM = "sensor.examplebank_sam_last_sync";
const ROBIN = "sensor.examplebank_robin_last_sync";
const HOUR = 60;

const refresh = (bankRefresh) =>
  householdHass({}, { send: answering({ bank_refresh: bankRefresh }) });

/** Filled: two connections to one bank. */
export const Filled = story(STATUS, {
  hass: householdHass(),
  play: shows(
    "Bank updates 2 of 4 today",
    "Example Bank, Sam 38 minutes ago",
    "Example Bank, Robin 2 hours ago",
    "Read the bank now",
  ),
});

/** The last try failed; the full message is in the title. */
export const Failed = story(STATUS, {
  hass: householdHass({
    [ROBIN]: sync("Robin", 1, 26 * HOUR, "Too many requests"),
  }),
  play: async (ctx) => {
    await shows("Example Bank, Robin Last try failed yesterday")(ctx);
    await expect(
      deepAll(ctx.canvasElement, "[title='Too many requests']"),
    ).toHaveLength(1);
  },
});

/** Reading now is refused for the hour. */
export const ReadNow = story(STATUS, {
  hass: refresh(() => ({
    results: [
      {
        title: "Example Bank",
        status: "skipped_hourly_limit",
        retry_in_min: 22,
        message: null,
      },
    ],
  })),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Read the bank now");
    await shows(
      "Example Bank: read less than an hour ago. Try again in 22 minutes.",
    )(ctx);
  },
});

/** Error: reading the bank fails. */
export const ReadFails = story(STATUS, {
  hass: refresh(() => {
    throw new Error("Bank offline");
  }),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Read the bank now");
    await shows("Bank offline")(ctx);
  },
});

/** Someone who is not an admin sees no button. */
export const NotAdmin = story(STATUS, {
  hass: { ...householdHass(), user: { name: "Robin", is_admin: false } },
  play: async (ctx) => {
    await shows("Example Bank, Sam")(ctx);
    await expect(deepAll(ctx.canvasElement, "button")).toHaveLength(0);
  },
});

/** An older bridge: the connections by their accounts, and no reads. */
export const OlderBridge = story(STATUS, {
  hass: householdHass({
    [SAM]: [new Date().toISOString(), {}],
    [ROBIN]: ["unknown", {}],
  }),
  play: async (ctx) => {
    await shows(
      "Example Bank, Joint, Sam now",
      "Example Bank, Robin Not read yet",
    )(ctx);
    await expect(deepText(ctx.canvasElement)).not.toContain("today");
  },
});

/** A long name and a failed read, at 320 px. */
export const Narrow = story(STATUS, {
  hass: householdHass({
    [SAM]: sync(
      "Alexandrina and Bartholomew together",
      4,
      23 * HOUR,
      "Too many requests",
    ),
  }),
  width: 320,
  play: fits("Bartholomew", "Last try failed", "23 hours ago"),
});

/** Empty: no bank connected. */
export const Empty = story(STATUS, {
  hass: { ...householdHass(), entities: {} },
  play: shows("No bank connected to Fibbers Bridge."),
});
