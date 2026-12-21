import { expect, waitFor } from "storybook/test";

import { householdHass, socketHass } from "../../src/household.js";
import { deepText, press, shows } from "../../src/shows.js";
import { story } from "../../src/story.js";

export default {
  title: "Cards/Finance/Bank Status",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Is the bank data fresh? When each bank was last read (and why the last try failed), how many of the day's reads are used, and for an admin a button that reads the bank now (`bank_refresh`). From Fibbers Bridge's last-sync and reads-today sensors. Invented household.",
      },
    },
  },
};

const STATUS = { type: "custom:fibbers-bank-status" };

const readAt = (iso, attributes = {}) => ({
  "sensor.examplebank_last_sync": [
    iso,
    {
      friendly_name: "Example Bank Last sync",
      device_class: "timestamp",
      ...attributes,
    },
  ],
});

const minutesAgo = (n) => new Date(Date.now() - n * 60_000).toISOString();

/** Filled: read 38 minutes ago; read now is refused for the hour. */
export const Filled = story(STATUS, {
  hass: householdHass(readAt(minutesAgo(38))),
  play: async (ctx) => {
    await shows(
      "Is the bank data fresh?",
      "Example Bank",
      "Joint balance · Robin balance · Sam balance",
      "Read 38 minutes ago",
      "Reads used today: 2 of 4",
    )(ctx);
    await press(ctx.canvasElement, "Read the bank now");
    await waitFor(() =>
      expect(deepText(ctx.canvasElement)).toContain(
        "Example Bank: read less than an hour ago. Try again in 22 minutes.",
      ),
    );
  },
});

/** A read failed and the data is a day old. */
export const Failed = story(STATUS, {
  hass: householdHass(
    readAt(minutesAgo(26 * 60), { last_error: "The bank asked to wait" }),
  ),
  play: shows("Read yesterday", "The last try failed: The bank asked to wait"),
});

/** Someone who is not an admin sees no button. */
export const NotAdmin = story(STATUS, {
  hass: {
    ...householdHass(readAt(minutesAgo(5))),
    user: { name: "Robin", is_admin: false },
  },
  play: async (ctx) => {
    await shows("Read 5 minutes ago")(ctx);
    expect(deepText(ctx.canvasElement)).not.toContain("Read the bank now");
  },
});

/** Loading: the bank hasn't been read since setup. */
export const NotReadYet = story(STATUS, {
  hass: householdHass(readAt("unknown")),
  play: shows("Not read yet"),
});

/** Empty: no bank connected. */
export const Empty = story(STATUS, {
  hass: householdHass({ "sensor.examplebank_last_sync": null }),
  play: shows("No bank connected to Fibbers Bridge."),
});

/** Error: reading the bank fails. */
export const ReadFails = story(STATUS, {
  hass: socketHass(
    () =>
      // eslint-disable-next-line prefer-promise-reject-errors -- HA rejects with a plain object
      Promise.reject({ code: "home_assistant_error", message: "Bank offline" }),
    readAt(minutesAgo(90)),
  ),
  play: async (ctx) => {
    await press(ctx.canvasElement, "Read the bank now");
    await shows("Bank offline")(ctx);
  },
});
