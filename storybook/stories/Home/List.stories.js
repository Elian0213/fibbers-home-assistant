import { expect, userEvent, waitFor } from "storybook/test";

import { fakeHass, twelveHours } from "../../src/fake-hass.js";
import { ALERT, alertHass } from "../../src/home/alert.js";
import { lightsHass } from "../../src/home/lights.js";
import { moreHass } from "../../src/home/more.js";
import { approval, dayBudget, householdHass } from "../../src/household.js";
import {
  closeDialog,
  deepAll,
  deepText,
  fits,
  press,
  shows,
} from "../../src/shows.js";
import { renderCard, story } from "../../src/story.js";

export default {
  title: "Cards/Home/List",
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Rows that show, switch or open something, or every entity that fits a filter. Invented household.",
      },
    },
  },
};

const list = (...rows) => ({ type: "custom:fibbers-list", rows });
const st = (state, name, attributes = {}, more = {}) => ({
  state,
  attributes: { friendly_name: name, ...attributes },
  ...more,
});
const hoursAgo = (n) => new Date(Date.now() - n * 3.6e6).toISOString();
const text = (el) => deepText(el).replace(/\s+/g, " ").trim();
const rowsOf = (el) => deepAll(el, "li").map(text);
const windowText = () =>
  deepAll(document.body, "[role=dialog]").map(text).join(" ");

/** A press on `name` opens a window with `said` in it. */
const opens = (name, said) => async (ctx) => {
  await press(ctx.canvasElement, name);
  await waitFor(() => expect(windowText()).toContain(said));
  await closeDialog();
};

/** A number, how many automations there are, and a page. */
export const ValueAndArrow = story(
  list(
    { entity: "sensor.kitchen_temperature", name: "Inside" },
    { domain: "automation" },
    {
      name: "System",
      icon: "solar:cpu-bold-duotone",
      secondary: "Memory, storage and network",
      tap_action: { action: "navigate", navigation_path: "/home/system" },
    },
  ),
  {
    hass: moreHass(),
    play: async (ctx) => {
      await fits(
        "Inside",
        "Kitchen",
        "20.4°",
        "Automations",
        "1 is off",
        "25",
      )(ctx);
      await opens("Automations", "Christmas lights")(ctx);
    },
  },
);

const SWITCH = {
  "input_boolean.guests": st("off", "Guests are here"),
  "switch.fan": st("on", "Fan"),
  "sensor.fan_power": st("14", "Fan power", { unit_of_measurement: "W" }),
};

/** A switch; its second line can come from another entity. */
export const Switches = story(
  list(
    { entity: "input_boolean.guests", secondary: "Keeps the hall light on" },
    { entity: "switch.fan", secondary_entity: "sensor.fan_power" },
  ),
  {
    hass: fakeHass(SWITCH),
    play: async (ctx) => {
      await fits("Guests are here", "Keeps the hall light on", "14 W")(ctx);
      const switches = () =>
        deepAll(ctx.canvasElement, "[role=switch]").map((s) => s.ariaChecked);
      expect(switches()).toEqual(["false", "true"]);
      deepAll(ctx.canvasElement, "[role=switch]")[0].click();
      await waitFor(() => expect(switches()).toEqual(["true", "true"]));
    },
  },
);

/** `confirm`: the first tap asks, the second one switches. */
export const AsksFirst = story(list({ entity: "switch.fan", confirm: true }), {
  hass: fakeHass(SWITCH),
  play: async (ctx) => {
    await shows("Fan")(ctx);
    const [control] = deepAll(ctx.canvasElement, "[role=switch]");
    control.click();
    await shows("Tap again: Fan")(ctx);
    expect(control.ariaChecked).toBe("true");
    control.click();
    await waitFor(() => expect(control.ariaChecked).toBe("false"));
  },
});

const HELPERS = {
  "input_datetime.day": st("07:00:00", "Day starts at", { has_time: true }),
  "input_datetime.holiday": st("2031-12-20", "Holiday starts", {
    has_date: true,
  }),
  "input_select.color": st("Warm white", "Daytime color", {
    options: ["Cool white", "Warm white", "Orange"],
  }),
  "input_number.stays_on": st("5", "Stays on", {
    min: 1,
    max: 30,
    step: 1,
    unit_of_measurement: "min",
  }),
};
const helpers = list(
  { entity: "input_datetime.day" },
  { entity: "input_datetime.holiday" },
  { entity: "input_select.color" },
  {
    entity: "input_number.stays_on",
    secondary: "after motion",
    control: "stepper",
  },
);

/** A time, a date, a choice and a number with plus and minus. */
export const Helpers = story(helpers, {
  hass: fakeHass(HELPERS),
  play: async (ctx) => {
    await fits("07:00", "2031-12-20", "Warm white", "5 min")(ctx);
    deepAll(ctx.canvasElement, "[role=group] button").at(-1).click();
    await shows("6 min")(ctx);
    await opens("Daytime color", "Cool white")(ctx);
  },
});

/** On the clock of the profile. */
export const TwelveHours = story(list({ entity: "input_datetime.day" }), {
  hass: twelveHours(fakeHass(HELPERS)),
  play: shows("7:00 AM"),
});

const PEOPLE = {
  "person.robin": st("home", "Robin"),
  "person.sam": st("not_home", "Sam"),
  "person.alex": st("Work", "Alex"),
};

/** Home, away or the zone somebody is in. Without a list of them: every person. */
export const People = story(
  { type: "custom:fibbers-list", filters: [{ domain: "person" }] },
  {
    hass: fakeHass(PEOPLE),
    play: async (ctx) => {
      await fits("Robin")(ctx);
      expect(rowsOf(ctx.canvasElement)).toEqual([
        "A Alex Work",
        "R Robin Home",
        "S Sam Away",
      ]);
    },
  },
);

/** `columns: 2`: tiles beside each other. */
export const PeopleAsTiles = story(
  {
    ...list({ entity: "person.robin" }, { entity: "person.sam" }),
    columns: 2,
  },
  {
    hass: fakeHass(PEOPLE),
    play: async (ctx) => {
      await fits("Robin", "Home", "Sam", "Away")(ctx);
      const [a, b] = deepAll(ctx.canvasElement, "button").map(
        (el) => el.getBoundingClientRect().top,
      );
      expect(a).toBe(b);
    },
  },
);

/** Motion that is over says when it was. */
export const Motion = story(list({ entity: "binary_sensor.kitchen_motion" }), {
  hass: moreHass(),
  play: fits("Kitchen motion", "Kitchen, 4 min ago"),
});

const ALARM = {
  "input_datetime.alarm": st("07:30:00", "Alarm time", { has_time: true }),
  "input_boolean.alarm": st("off", "Alarm"),
};

/** The alarm: a switch, and a tap on its name opens the window. */
export const Alarm = story(
  list({
    kind: "alarm",
    time: "input_datetime.alarm",
    enable: "input_boolean.alarm",
  }),
  {
    hass: fakeHass(ALARM),
    play: async (ctx) => {
      await fits("Alarm 07:30", "Off, every day")(ctx);
      deepAll(ctx.canvasElement, "[role=switch]")[0].click();
      await waitFor(() =>
        expect(text(ctx.canvasElement)).toMatch(/(Today|Tomorrow), 07:30/),
      );
    },
  },
);

/** With a page of its own it says the time and the days, and has no switch. */
export const AlarmWithAPage = story(
  list({
    kind: "alarm",
    time: "input_datetime.alarm",
    enable: "input_boolean.alarm",
    tap_action: { action: "navigate", navigation_path: "/home/alarm" },
  }),
  {
    hass: fakeHass(ALARM),
    play: async (ctx) => {
      await fits("Alarm", "Off, 07:30 every day")(ctx);
      expect(deepAll(ctx.canvasElement, "[role=switch]")).toHaveLength(0);
      const { pathname, search } = window.location;
      await press(ctx.canvasElement, "Alarm");
      expect(window.location.pathname).toBe("/home/alarm");
      window.history.replaceState(null, "", pathname + search);
    },
  },
);

/** It's on, on days nobody understands: the time is there still. */
export const AlarmOnOddDays = story(
  list({
    kind: "alarm",
    time: "input_datetime.alarm",
    enable: "input_boolean.alarm",
    days: "input_select.days",
    tap_action: { action: "navigate", navigation_path: "/home/alarm" },
  }),
  {
    hass: fakeHass({
      ...ALARM,
      "input_boolean.alarm": st("on", "Alarm"),
      "input_select.days": st("Sometimes", "Days"),
    }),
    play: fits("Alarm", "On, 07:30"),
  },
);

/** Lights: how bright, with a bar; the switch switches, the name opens the window. */
export const Lights = story(
  list(
    { entity: "light.living_room", name: "Living room" },
    { entity: "light.kitchen" },
    { entity: "light.hall" },
    { entity: "light.bedroom" },
  ),
  {
    hass: lightsHass(),
    play: async (ctx) => {
      await waitFor(() =>
        expect(rowsOf(ctx.canvasElement)).toEqual([
          "Living room 2 of 3 on, 80%",
          "Kitchen 10%",
          "Hall Off",
          "Bedroom Offline",
        ]),
      );
      expect(deepAll(ctx.canvasElement, "li .fib-dots").length).toBe(4);
      expect(deepAll(ctx.canvasElement, "[role=switch]")).toHaveLength(3);
      await press(ctx.canvasElement, "Living room");
      await waitFor(() =>
        expect(
          deepAll(document.body, "[role=dialog]").map(text).join(),
        ).toContain("Living room"),
      );
      await closeDialog();
    },
  },
);

const battery = (name, pct) =>
  st(String(pct), name, { device_class: "battery", unit_of_measurement: "%" });

/** Batteries: a bar each, in orange when it's nearly empty. */
export const Batteries = story(
  {
    type: "custom:fibbers-list",
    filters: [{ attributes: { device_class: "battery" } }],
  },
  {
    hass: {
      ...fakeHass({
        "sensor.dimmer": battery("Dimmer switch Battery", 1),
        "sensor.hall": battery("Hall switch", 92),
        "sensor.gone": battery("Old switch", "unknown"),
      }),
      // A battery has the name of its device.
      entities: { "sensor.dimmer": { device_id: "d1" } },
      devices: { d1: { name: "Dimmer switch" } },
    },
    play: async ({ canvasElement }) => {
      await waitFor(() =>
        expect(rowsOf(canvasElement).slice(0, 2)).toEqual([
          "Dimmer switch 1%",
          "Hall switch 92%",
        ]),
      );
      const fills = deepAll(canvasElement, "li span[style*=background]").map(
        (el) => el.style.background,
      );
      expect(fills).toEqual(["var(--color-orange)", "var(--color-bar)"]);
    },
  },
);

const backup = (hours, more = {}) =>
  fakeHass({
    "sensor.backup": st(hoursAgo(hours), "Backup", {
      device_class: "timestamp",
    }),
    ...more,
  });
const BACKUP = { kind: "backup", entity: "sensor.backup" };
const inOrange = (el) => deepAll(el, ".text-orange").map(text).join(" ");

export const Backup = story(list({ ...BACKUP, next: "sensor.next" }), {
  hass: backup(5, {
    "sensor.next": st("2031-03-04T08:22:00", "Next backup", {
      device_class: "timestamp",
    }),
  }),
  play: async (ctx) => {
    await fits("Backup", "5 hr ago, next 08:22")(ctx);
    expect(inOrange(ctx.canvasElement)).toBe("");
  },
});

/** Too long ago. */
export const BackupOld = story(list(BACKUP), {
  hass: backup(30),
  play: async (ctx) => {
    await shows("1 d ago")(ctx);
    expect(inOrange(ctx.canvasElement)).toBe("1 d ago");
  },
});

export const BackupFailed = story(
  list({ ...BACKUP, result: "binary_sensor.backup" }),
  {
    hass: backup(5, { "binary_sensor.backup": st("off", "Backup result") }),
    play: async (ctx) => {
      await shows("Failed, 5 hr ago")(ctx);
      expect(inOrange(ctx.canvasElement)).toBe("Failed, 5 hr ago");
    },
  },
);

const day = (days) =>
  new Date(Date.now() + days * 864e5).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
  });
const BANK = list({ kind: "bank" });

/** The bank gives nothing any more until someone approves again. */
export const Bank = story(BANK, {
  hass: householdHass(approval("Robin", -2)),
  play: async (ctx) => {
    const start = window.location.href;
    await fits(
      "The bank asks you to approve again",
      `Robin: Amounts stopped on ${day(-2)}`,
    )(ctx);
    await press(ctx.canvasElement, "Approve at the bank");
    expect(window.location.pathname).toBe(
      "/config/integrations/integration/fibbers_bridge",
    );
    window.history.replaceState(null, "", start);
  },
});

/** Both banks, before the access ends. */
export const BankEndsSoon = story(BANK, {
  hass: householdHass({ ...approval("Robin", 5), ...approval("Sam", 6) }),
  play: async (ctx) => {
    await fits(
      `Robin: Access ends on ${day(5)}`,
      `Sam: Access ends on ${day(6)}`,
    )(ctx);
  },
});

/** Someone who isn't an admin can't approve. */
export const BankNotAdmin = story(BANK, {
  hass: {
    ...householdHass(approval("Robin", -2)),
    user: { name: "Sam", is_admin: false },
  },
  play: async (ctx) => {
    await fits("The bank asks you to approve again")(ctx);
    expect(deepAll(ctx.canvasElement, "button")).toEqual([]);
  },
});

/** Nothing to approve: no room, and it comes by itself. */
export const BankHidden = story(BANK, {
  hass: householdHass(),
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector("fibbers-list");
    expect(card.getBoundingClientRect().height).toBe(0);
    card.hass = householdHass(approval("Robin", -2));
    await waitFor(() =>
      expect(card.getBoundingClientRect().height).toBeGreaterThan(100),
    );
  },
});

/** With a row beside it. */
export const BankAndMore = story(list({ kind: "bank" }, { window: "bills" }), {
  hass: householdHass(approval("Robin", -2)),
  play: async (ctx) => {
    await fits("The bank asks you to approve again", "Fixed costs")(ctx);
    expect(rowsOf(ctx.canvasElement)).toHaveLength(1);
  },
});

export const BackupNone = story(list(BACKUP), {
  hass: fakeHass({ "sensor.backup": st("unknown", "Backup") }),
  play: fits("No backup found"),
});

const NEEDS = { kind: "needs_you", checks: ALERT.rows[0].checks };
const FINE = {
  "sensor.dimmer_switch_battery": { state: "64" },
  "light.bedroom": { state: "off" },
  "update.home_assistant_core": { state: "off" },
  "update.radio_one": { state: "off" },
  "update.hall_sensor": { state: "off" },
};

/** One row for everything that needs you. */
export const NeedsYou = story(list(NEEDS), {
  hass: alertHass(),
  play: async (ctx) => {
    await fits("3 things need you", "Battery, lamp, updates")(ctx);
    await opens("3 things need you", "It needs a new battery.")(ctx);
  },
});

/** `each`: a row for each of them. */
export const NeedsYouEach = story(
  { ...list({ ...NEEDS, each: true }), title: "Needs you" },
  {
    hass: alertHass(),
    play: fits(
      "Needs you",
      "Dimmer switch",
      "Battery 1%, needs a new one",
      "Bedroom lamp",
      "3 updates available",
    ),
  },
);

/** Nothing is wrong: no room at all. It comes back by itself. */
export const NeedsYouHidden = {
  ...story(list(NEEDS), {
    play: async ({ canvasElement }) => {
      const [card] = deepAll(canvasElement, "div > *").filter(
        (el) => el.localName === "fibbers-list",
      );
      expect(card).toBeUndefined();
      const hidden = canvasElement.querySelector("fibbers-list");
      expect(hidden.getBoundingClientRect().height).toBe(0);
      hidden.hass = alertHass();
      await waitFor(() =>
        expect(hidden.getBoundingClientRect().height).toBeGreaterThan(60),
      );
    },
  }),
  render: () => renderCard(list(NEEDS), alertHass(FINE)),
};

/** Next to other rows it's only left out. */
export const NeedsYouBesideOthers = story(
  list(NEEDS, { name: "System", icon: "solar:cpu-bold-duotone" }),
  {
    hass: alertHass(FINE),
    play: async (ctx) => {
      await shows("System")(ctx);
      expect(rowsOf(ctx.canvasElement)).toEqual(["System"]);
    },
  },
);

const FINANCE = list(
  { window: "savings" },
  { window: "bills" },
  { window: "coming_in" },
);
const PLAN = "sensor.household_day_budget";
const finance = (play, more = {}) =>
  story(FINANCE, { hass: householdHass(), width: 360, play, ...more });

/** The finance windows. */
export const FinanceWindows = finance(async (ctx) => {
  await fits("Savings, in and out", "Fixed costs", "Coming in")(ctx);
  await opens("Fixed costs", "Gridline Energy")(ctx);
});

export const FinanceSavings = finance(
  opens("Savings, in and out", "Month by month"),
);

/** The focus goes into the window; Escape closes it and gives the focus back. */
export const FinanceComingIn = finance(async (ctx) => {
  await shows("Coming in")(ctx);
  const button = deepAll(ctx.canvasElement, "button").at(-1);
  button.focus();
  button.click();
  await waitFor(() => expect(windowText()).toContain("Salary Sam, in 18 days"));
  await waitFor(() =>
    expect(document.activeElement?.localName).toBe("fibbers-window"),
  );
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(button.getRootNode().activeElement).toBe(button));
});

/** Beside each other where there is room. */
export const FinanceWide = finance(
  async (ctx) => {
    await shows("Coming in")(ctx);
    const tops = deepAll(ctx.canvasElement, "li").map(
      (li) => li.getBoundingClientRect().top,
    );
    expect(new Set(tops).size).toBe(1);
  },
  { width: 1200 },
);

/** The bridge has no day budget yet, and later it has. */
export const FinanceUnknown = {
  ...finance(async (ctx) => {
    await shows("Not known yet")(ctx);
    const card = ctx.canvasElement.querySelector("fibbers-list");
    card.hass = { ...card.hass, states: householdHass().states };
    await waitFor(() =>
      expect(text(ctx.canvasElement)).not.toContain("Not known yet"),
    );
  }),
  render: () =>
    renderCard(FINANCE, householdHass({ [PLAN]: [dayBudget()[0], {}] })),
};

export const FinanceOffline = finance(shows("Not available"), {
  hass: householdHass({ [PLAN]: ["unavailable", {}] }),
});

const lamp = (name, state, hours) =>
  st(state, name, {}, { last_changed: hoursAgo(hours) });
const LAMPS = {
  "light.hall": lamp("Hall", "unavailable", 2),
  "light.attic": lamp("Attic", "unavailable", 5),
  "light.desk": lamp("Desk", "on", 1),
  "light.old": lamp("Old lamp", "unavailable", 90),
};
const FILTERED = {
  type: "custom:fibbers-list",
  title: "Offline",
  filters: [{ domain: "light", state: "unavailable" }],
  exclude: [{ entity_id: "old" }],
  empty: "Every lamp answers",
};

/** Every entity that fits, by name. One that no longer fits goes away. */
export const Filters = {
  ...story(FILTERED, {
    play: async (ctx) => {
      await fits("Offline")(ctx);
      expect(rowsOf(ctx.canvasElement)).toEqual([
        "Attic Offline",
        "Hall Offline",
      ]);
      const card = ctx.canvasElement.querySelector("fibbers-list");
      card.hass = fakeHass({ ...LAMPS, "light.attic": lamp("Attic", "on", 0) });
      await waitFor(() =>
        expect(rowsOf(ctx.canvasElement)).toEqual(["Hall Offline"]),
      );
    },
  }),
  render: () => renderCard(FILTERED, fakeHass(LAMPS)),
};

/** The oldest change first, how long ago, and never more than `max`. */
export const FiltersByTime = story(
  { ...FILTERED, sort: "last_changed", secondary: "last_changed", max: 1 },
  {
    hass: fakeHass(LAMPS),
    play: async (ctx) => {
      await shows("5 hr ago")(ctx);
      expect(rowsOf(ctx.canvasElement)).toEqual(["Attic 5 hr ago"]);
    },
  },
);

/** The second line from an attribute. */
export const FiltersWithAttribute = story(
  { ...FILTERED, filters: [{ domain: "light" }], secondary: "attribute:model" },
  {
    hass: fakeHass({ "light.desk": st("on", "Desk", { model: "Bulb A1" }) }),
    play: fits("Desk", "Bulb A1"),
  },
);

/** Nothing fits. */
export const FiltersEmpty = story(FILTERED, {
  hass: fakeHass({ "light.desk": lamp("Desk", "on", 1) }),
  play: fits("Every lamp answers"),
});

/** `show`: the first ones, and a button for the rest. */
export const ShowAll = story(
  { ...FILTERED, filters: [{ domain: "automation" }], title: "All", show: 5 },
  {
    hass: moreHass(),
    play: async ({ canvasElement }) => {
      await press(canvasElement, "All 25");
      await waitFor(() => expect(rowsOf(canvasElement)).toHaveLength(25));
      await press(canvasElement, "Less");
      await waitFor(() => expect(rowsOf(canvasElement)).toHaveLength(5));
    },
  },
);

/** A wrong id says which option it came from; offline keeps the name. */
export const OfflineAndWrongId = story(
  list(
    { entity: "light.hall" },
    { entity: "light.hal", name: "Hall" },
    { kind: "alarm", time: "input_datetime.alram" },
    {
      kind: "alarm",
      time: "input_datetime.alarm",
      enable: "input_boolean.alram",
    },
    { kind: "backup", entity: "sensor.bakcup" },
  ),
  {
    hass: fakeHass({ ...LAMPS, ...ALARM }),
    play: fits(
      "Hall",
      "Offline",
      "light.hal doesn't exist (option entity)",
      "input_datetime.alram doesn't exist (option time)",
      "input_boolean.alram doesn't exist (option enable)",
      "sensor.bakcup doesn't exist (option entity)",
    ),
  },
);

/** On the narrowest phone names wrap. */
export const Narrow = story(helpers, {
  hass: fakeHass(HELPERS),
  width: 304,
  play: fits("Holiday starts", "Warm white", "5 min"),
});

/** A lamp has a switch. Its name opens it. */
export const Lamps = story(
  list({ entity: "light.desk" }, { entity: "cover.blinds", control: "switch" }),
  {
    hass: fakeHass({
      "light.desk": st("on", "Desk"),
      "cover.blinds": st("open", "Blinds"),
    }),
    play: async (ctx) => {
      await fits("Desk", "Blinds")(ctx);
      const [desk, blinds] = deepAll(ctx.canvasElement, "[role=switch]");
      expect(blinds.ariaChecked).toBe("true");
      desk.click();
      await waitFor(() => expect(desk.ariaChecked).toBe("false"));
    },
  },
);

/** A number nobody knows has no plus and minus. */
export const NumberUnknown = story(
  list({ entity: "input_number.stays_on", control: "stepper" }),
  {
    hass: fakeHass({
      "input_number.stays_on": {
        ...HELPERS["input_number.stays_on"],
        state: "unknown",
      },
    }),
    play: async (ctx) => {
      await shows("Stays on", "unknown")(ctx);
      expect(deepAll(ctx.canvasElement, "[role=group]")).toEqual([]);
    },
  },
);

/** The same number twice, each with a step of its own. */
export const SameNumberTwice = story(
  list(
    { entity: "input_number.stays_on", control: "stepper" },
    { entity: "input_number.stays_on", control: "stepper", step: 10 },
  ),
  {
    hass: fakeHass(HELPERS),
    play: async (ctx) => {
      await shows("5 min")(ctx);
      deepAll(ctx.canvasElement, "[role=group] button").at(-1).click();
      await shows("11 min")(ctx);
    },
  },
);

/** What needs you is nothing, but a filter found something: the card stays. */
export const NeedsYouWithFilter = story(
  { ...list(NEEDS), filters: [{ domain: "sensor" }] },
  { hass: alertHass(FINE), play: fits("Dimmer switch") },
);

/** In the editor of Home Assistant: always there, and nothing opens. */
export const InTheEditor = {
  ...story(list(NEEDS), {
    play: async (ctx) => {
      await shows("All clear")(ctx);
      ctx.canvasElement.querySelector("fibbers-list").hass = alertHass();
      await press(ctx.canvasElement, "3 things need you");
      expect(document.querySelector("fibbers-window[open]")).toBeNull();
    },
  }),
  render: () => {
    const card = renderCard(list(NEEDS), alertHass(FINE));
    card.preview = true;
    return card;
  },
};

/** A row tells its window the name and what belongs to it. */
export const NameAndRelated = story(
  list({
    entity: "binary_sensor.kitchen_motion",
    name: "Motion",
    related: ["input_boolean.kitchen_motion_light"],
  }),
  {
    hass: moreHass(),
    play: async ({ canvasElement }) => {
      let asked;
      const hear = (e) => {
        asked = e.detail;
      };
      canvasElement.addEventListener("hass-more-info", hear, { once: true });
      await press(canvasElement, "Motion");
      expect(asked).toEqual({
        entityId: "binary_sensor.kitchen_motion",
        name: "Motion",
        related: ["input_boolean.kitchen_motion_light"],
      });
    },
  },
);

/** No automations at all. */
export const NoAutomations = story(list({ domain: "automation" }), {
  hass: fakeHass({}),
  play: fits("Automations", "0"),
});
