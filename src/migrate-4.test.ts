import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { parse } from "yaml";

import * as script from "../scripts/migrate-4.mjs";

type Card = Record<string, unknown>;
interface Note {
  where: string;
  text: string;
}
const migrateCard = script.migrateCard as (
  old: Card,
  at?: { view?: string },
) => { cards: Card[]; notes: string[] };
const migrateText = script.migrateText as (text: string) => {
  text: string;
  changes: object[];
  notes: Note[];
};

const move = (type: string, options: Card = {}) =>
  migrateCard({ type: `custom:fibbers-${type}`, ...options });
const card = (type: string, options: Card = {}): Card => ({
  type: `custom:fibbers-${type}`,
  ...options,
});
/** One card in, one card out, with nothing to say. */
const becomes = (type: string, options: Card, to: string, more: Card): void => {
  const { cards, notes } = move(type, options);
  expect(cards).toEqual([card(to, more)]);
  expect(notes).toEqual([]);
};
const says = (type: string, options: Card): string =>
  move(type, options).notes.join("\n");

describe("titles", () => {
  test("section, greeting, finance-title and back", () => {
    becomes("section", { label: "Rooms" }, "title", {
      title: "Rooms",
      variant: "part",
    });
    becomes(
      "section",
      { label: "Lights", variant: "page", entity: "light.all" },
      "title",
      { title: "Lights", entity: "light.all" },
    );
    becomes("greeting", { people: ["person.sam"] }, "title", {
      variant: "home",
      people: ["person.sam"],
    });
    becomes("finance-title", { page: "plan" }, "title", { page: "plan" });
    becomes("back", { label: "More", fallback: "/home/more" }, "title", {
      title: "More",
      back: "/home/more",
    });
  });

  test("a way back without a label gets the title of the view", () => {
    const { cards } = migrateCard(card("back", { fallback: "/x" }), {
      view: "Alarm",
    });
    expect(cards[0].title).toBe("Alarm");
  });
});

describe("buttons", () => {
  test("chips: the action, and what makes one active", () => {
    const action = { action: "toggle" };
    becomes(
      "chips",
      {
        chips: [
          { name: "A", action },
          { name: "B", tap_action: action, entity: "light.a" },
          { name: "C", entity: "switch.c", active_when: { state: "on" } },
        ],
      },
      "buttons",
      {
        buttons: [
          { name: "A", tap_action: action },
          { name: "B", tap_action: action, entity: "light.a" },
          {
            name: "C",
            entity: "switch.c",
            // It only showed the state.
            tap_action: { action: "none" },
            active_when: { entity: "switch.c", state: "on" },
          },
        ],
      },
    );
  });

  test("scene", () => {
    becomes(
      "scene",
      { favourites: 6, scenes: [{ scene: "scene.a", name: "A", icon: "i" }] },
      "buttons",
      { show: 6, buttons: [{ entity: "scene.a", name: "A", icon: "i" }] },
    );
  });

  test("master: what goes off, and asking first", () => {
    const targets = { lights: ["light.a"], media_stop: ["media_player.b"] };
    becomes(
      "master",
      { name: "All off", confirm: "hold", targets },
      "buttons",
      { buttons: [{ name: "All off", confirm: true, targets }] },
    );
    expect(says("master", { targets, undo: 0, tone: "red" })).toMatch(
      /undo: 0[\s\S]*tone: red|tone: red[\s\S]*undo: 0/,
    );
  });

  test("select: buttons under a title, else a row", () => {
    becomes(
      "select",
      { entity: "input_select.r", mode: "chips", chips_max: 5, header: false },
      "buttons",
      { entity: "input_select.r", show: 5 },
    );
    becomes(
      "select",
      { entity: "input_select.r", name: "Station", player: "media_player.a" },
      "list",
      {
        rows: [
          {
            entity: "input_select.r",
            name: "Station",
            player: "media_player.a",
          },
        ],
      },
    );
  });
});

describe("lists", () => {
  test("rows stay rows", () => {
    const rows = [{ domain: "automation", name: "A" }];
    becomes("rows", { rows }, "list", { rows });
  });

  test("entities", () => {
    const filters = [{ domain: "light", state: "on" }];
    becomes(
      "entities",
      { title: "On", filters, sort: "name", max: 5, empty: "None" },
      "list",
      { title: "On", filters, sort: "name", max: 5, empty: "None" },
    );
  });

  test("toggle, datetime and backup", () => {
    becomes(
      "toggle",
      { entity: "switch.a", confirm: true, secondary: "Pump" },
      "list",
      { rows: [{ entity: "switch.a", confirm: true, secondary: "Pump" }] },
    );
    becomes("datetime", { entity: "input_datetime.a", name: "At" }, "list", {
      rows: [{ entity: "input_datetime.a", name: "At" }],
    });
    becomes("backup", { entity: "sensor.b", stale_hours: 30 }, "list", {
      rows: [{ kind: "backup", entity: "sensor.b", stale_hours: 30 }],
    });
  });

  test("presence: these people, or every person", () => {
    becomes(
      "presence",
      { people: ["person.a", "person.b"], title: false, count: false },
      "list",
      { columns: 2, rows: [{ entity: "person.a" }, { entity: "person.b" }] },
    );
    const { cards, notes } = move("presence");
    expect(cards[0].filters).toEqual([{ domain: "person" }]);
    expect(notes.join()).toContain("heading");
  });

  test("plan-links: the three windows", () => {
    becomes("plan-links", {}, "list", {
      rows: [
        { window: "savings" },
        { window: "bills" },
        { window: "coming_in" },
      ],
    });
  });

  test("alert: one row, or a row for each thing", () => {
    const checks = [{ type: "updates" }];
    becomes("alert", { variant: "compact", checks }, "list", {
      rows: [{ kind: "needs_you", checks }],
    });
    becomes("alert", { checks }, "list", {
      rows: [{ kind: "needs_you", checks, each: true }],
    });
  });

  test("alarm keeps every option of its window", () => {
    becomes(
      "alarm",
      {
        variant: "compact",
        time: "input_datetime.a",
        enable: "input_boolean.a",
        config_path: "/alarm",
      },
      "list",
      {
        rows: [
          {
            kind: "alarm",
            time: "input_datetime.a",
            enable: "input_boolean.a",
            config_path: "/alarm",
          },
        ],
      },
    );
  });

  test("scheduler: a row for each helper, to look at", () => {
    const { cards, notes } = move("scheduler", {
      name: "Wake up",
      time: "input_datetime.a",
      enable: "input_boolean.a",
      duration: "input_number.d",
      days: ["input_boolean.mon", { entity: "input_boolean.tue", name: "Tue" }],
    });
    expect(cards).toEqual([
      card("list", {
        title: "Wake up",
        rows: [
          { entity: "input_boolean.a" },
          { entity: "input_datetime.a" },
          { entity: "input_number.d", control: "stepper" },
          { entity: "input_boolean.mon" },
          { entity: "input_boolean.tue", name: "Tue" },
        ],
      }),
    ]);
    expect(notes).toHaveLength(1);
  });
});

describe("values, lights and sensors", () => {
  test("number and climate", () => {
    becomes("number", { entity: "number.a", unit: "%", step: 5 }, "value", {
      entity: "number.a",
      unit: "%",
      step: 5,
    });
    becomes("climate", { entity: "climate.a", name: "Heat" }, "value", {
      entity: "climate.a",
      name: "Heat",
    });
  });

  test("room, light-group and light-row", () => {
    becomes(
      "room",
      { name: "Hall", entities: ["light.a"], temperature_entity: "sensor.t" },
      "light",
      {
        size: "small",
        name: "Hall",
        entities: ["light.a"],
        temperature_entity: "sensor.t",
      },
    );
    becomes(
      "light-group",
      { entity: "light.all", scenes: ["scene.a"] },
      "light",
      {
        entity: "light.all",
        scenes: ["scene.a"],
      },
    );
    // It only had less room around it.
    becomes("light-row", { entity: "light.a", compact: true }, "light", {
      entity: "light.a",
    });
    expect(says("room", { name: "H", area: "hall", sheet: "hall" })).toContain(
      "sheet: hall",
    );
    expect(
      says("light-group", { entity: "light.all", members: ["light.b"] }),
    ).toContain("light.b");
  });

  test("light-detail: the lamps, with the wheel in the window", () => {
    const { cards, notes } = move("light-detail", {
      entity: "light.a",
      siblings: ["light.b"],
      favourites: [[2700]],
    });
    expect(cards).toEqual([
      card("light", { entities: ["light.a", "light.b"] }),
    ]);
    expect(notes.join("\n")).toContain("favourites: [[2700]]");
    expect(notes.join("\n")).toContain("window");
  });

  test("stat, graph, weather and sysmon", () => {
    becomes(
      "stat",
      { entity: "sensor.a", sub: "Upstairs", decimals: 1 },
      "sensor",
      { entity: "sensor.a", secondary: "Upstairs", decimals: 1 },
    );
    becomes("graph", { variant: "tile", entity: "sensor.a" }, "sensor", {
      entity: "sensor.a",
      graph: true,
    });
    becomes("weather", { variant: "tile", entity: "weather.a" }, "sensor", {
      entity: "weather.a",
    });
    const { cards } = move("sysmon", {
      title: "Server",
      metrics: [{ label: "Memory", entity: "sensor.m", unit: "%" }],
      graph: "sensor.m",
    });
    expect(cards).toEqual([
      card("title", { title: "Server", variant: "part" }),
      card("sensor", {
        bars: true,
        metrics: [{ name: "Memory", entity: "sensor.m", unit: "%" }],
      }),
      card("sensor", { entity: "sensor.m", graph: true }),
    ]);
  });

  test("a stat without an entity is a row with its text", () => {
    const { cards, notes } = move("stat", { name: "Rent", value: "€845" });
    expect(cards).toEqual([
      card("list", { rows: [{ name: "Rent", secondary: "€845" }] }),
    ]);
    expect(notes).toHaveLength(1);
  });

  test("the color of a graph is said, not dropped", () => {
    expect(says("graph", { entity: "sensor.a", color: "red", hours: 48 })).toBe(
      "color: red isn't used any more\nhours: 48 isn't used any more",
    );
  });
});

describe("player and remote", () => {
  test("media", () => {
    becomes(
      "media",
      { entity: "media_player.a", compact: true, group: ["media_player.b"] },
      "player",
      { entity: "media_player.a", compact: true, group: ["media_player.b"] },
    );
    expect(says("media", { entity: "media_player.a", sources: "auto" })).toBe(
      "sources: auto isn't used any more",
    );
  });

  test("remote: the same, without swiping and controls", () => {
    const devices = [
      {
        entity: "remote.a",
        controls: [{ entity: "switch.x" }],
        sources: "auto",
      },
    ];
    const { cards, notes } = move("remote", { devices, swipe: false });
    expect(cards).toEqual([
      card("remote", { devices: [{ entity: "remote.a", sources: "auto" }] }),
    ]);
    expect(notes.join("\n")).toContain("switch.x");
    expect(notes.join("\n")).toContain("swipe: false");
  });

  test("remote: the shape of the arrows has other names, for one device and for more", () => {
    const names = { swipe: "touchpad", both: "touchpad", grid: "buttons" };
    Object.entries(names).forEach(([old, now]) => {
      const one = { entity: "remote.a", dpad: old };
      const single = move("remote", one);
      expect(single.cards).toEqual([card("remote", { ...one, dpad: now })]);
      expect(single.notes).toEqual([`remote.a: dpad: ${old} is ${now} now`]);
      expect(move("remote", { devices: [one] }).cards).toEqual([
        card("remote", { devices: [{ ...one, dpad: now }] }),
      ]);
    });
    ["touchpad", "buttons"].forEach((dpad) =>
      becomes("remote", { entity: "remote.a", dpad }, "remote", {
        entity: "remote.a",
        dpad,
      }),
    );
  });

  test("remote: what a device has no longer is said", () => {
    const { cards, notes } = move("remote", {
      entity: "remote.a",
      name: "Box",
      icon: "mdi:tv",
      touchpad: { size: "large", momentum: false },
      sources: ["One", { name: "Two", picture: "/local/two.png" }],
      controls: [{ entity: "switch.a" }],
      swipe: false,
      keyboard: false,
    });
    expect(cards).toEqual([
      card("remote", {
        entity: "remote.a",
        name: "Box",
        touchpad: { momentum: false },
        sources: ["One", { name: "Two" }],
        keyboard: false,
      }),
    ]);
    expect(notes).toEqual([
      "Box: touchpad.size: large isn't used any more",
      "Box: the picture of Two isn't used any more",
      "Box: icon: mdi:tv isn't used any more",
      'Box: controls: [{"entity":"switch.a"}] isn\'t used any more',
      "swipe: false isn't used any more",
    ]);
    expect(
      move("remote", { entity: "remote.a", touchpad: { size: 300 } }).cards,
    ).toEqual([card("remote", { entity: "remote.a" })]);
  });

  test("remote: only a speaker is a player", () => {
    const { cards, notes } = move("remote", {
      media_player: "media_player.a",
      name: "Speaker",
      volume_entity: "media_player.b",
      remember: false,
      grid_options: { columns: 6 },
    });
    expect(cards).toEqual([
      card("player", {
        entity: "media_player.a",
        name: "Speaker",
        grid_options: { columns: 6 },
      }),
    ]);
    expect(notes).toEqual([
      "Speaker has no remote: it's a player now",
      "Speaker: volume_entity: media_player.b isn't used any more",
      "remember: false isn't used any more",
    ]);
  });

  test("remote: a speaker in it is a player under it", () => {
    const speaker = { name: "Speaker", media_player: "media_player.s" };
    const { cards, notes } = move("remote", {
      devices: [{ entity: "remote.a" }, speaker],
      grid_options: { columns: 12 },
    });
    expect(cards).toEqual([
      card("remote", {
        devices: [{ entity: "remote.a" }],
        grid_options: { columns: 12 },
      }),
      card("player", {
        name: "Speaker",
        entity: "media_player.s",
        grid_options: { columns: 12 },
      }),
    ]);
    expect(notes).toHaveLength(1);
    expect(move("remote", { devices: [speaker] }).cards).toEqual([
      card("player", { name: "Speaker", entity: "media_player.s" }),
    ]);
  });
});

describe("what goes", () => {
  test("collapse: a title, and its cards under it", () => {
    const { cards, notes } = move("collapse", {
      title: "More",
      open: true,
      cards: [card("number", { entity: "number.a" }), { type: "markdown" }],
    });
    expect(cards).toEqual([
      card("title", { title: "More", variant: "part" }),
      card("value", { entity: "number.a" }),
      { type: "markdown" },
    ]);
    expect(notes.join()).toContain("fold");
  });

  test("sheet: gone, with what was in it in the report", () => {
    const { cards, notes } = move("sheet", {
      id: "hall",
      cards: [card("toggle", { entity: "switch.a" })],
    });
    expect(cards).toEqual([]);
    expect(notes.join("\n")).toContain("custom:fibbers-list");
    expect(notes.join("\n")).toContain("switch.a");
  });
});

describe("finance and the menu", () => {
  test("goal and accounts lose their variants, the home one stays", () => {
    becomes("goal", { variant: "home", name: "House" }, "goal", {
      variant: "home",
      name: "House",
    });
    becomes("goal", { variant: "compact" }, "goal", {});
    expect(says("goal", { variant: "full" })).toContain("variant: full");
    becomes("accounts", { variant: "compact" }, "accounts", {});
  });

  test("the rest is left as it is", () => {
    ["today", "week", "period", "nav"].forEach((type) =>
      becomes(type, { tabs: [] }, type, { tabs: [] }),
    );
  });
});

describe("every card", () => {
  test("keeps its place and its conditions", () => {
    const place = {
      grid_options: { columns: 6 },
      visibility: [{ condition: "screen" }],
      view_layout: { position: "sidebar" },
    };
    becomes("number", { entity: "number.a", ...place }, "value", {
      entity: "number.a",
      ...place,
    });
  });

  test("an option nobody knows is said", () => {
    expect(says("section", { label: "A", colour: "x" })).toBe(
      "colour: x isn't used any more",
    );
  });

  test("a card of someone else is not touched", () => {
    const other = { type: "custom:mushroom-card", label: "A" };
    expect(migrateCard(other)).toEqual({ cards: [other], notes: [] });
  });
});

describe("what an old card allowed and the new one doesn't", () => {
  test("one target as a text", () => {
    expect(move("master", { targets: { lights: "light.a" } }).cards).toEqual([
      card("buttons", { buttons: [{ targets: { lights: ["light.a"] } }] }),
    ]);
  });

  test("something that isn't a lamp in a room", () => {
    const room = { name: "Hall", entities: ["light.a", "switch.b"] };
    const { cards, notes } = move("room", room);
    expect(cards).toEqual([
      card("light", { size: "small", name: "Hall", entities: ["light.a"] }),
    ]);
    expect(notes).toEqual(["switch.b isn't a lamp: it's left out"]);
  });

  test("a light card with no lamp at all is a row", () => {
    const { cards, notes } = move("light-row", {
      entity: "switch.a",
      name: "Fan",
    });
    expect(cards).toEqual([
      card("list", { rows: [{ entity: "switch.a", name: "Fan" }] }),
    ]);
    expect(notes).toEqual(["switch.a isn't a lamp: it's a row now"]);
    expect(move("light-group", { entity: "group.a" }).cards).toEqual([
      card("list", { rows: [{ entity: "group.a" }] }),
    ]);
  });

  test("a card with nothing in it goes", () => {
    const empty: [string, Card][] = [
      ["chips", { chips: [] }],
      ["scene", { scenes: [] }],
      ["rows", { rows: [] }],
      ["presence", { people: [], title: false }],
      ["room", { name: "A", entities: [] }],
      ["graph", { data: [1, 2] }],
    ];
    empty.forEach(([type, options]) => {
      const { cards, notes } = move(type, options);
      expect([type, cards]).toEqual([type, []]);
      expect(notes.join()).toContain("nothing to show");
    });
  });

  test("zero for how many", () => {
    const { cards, notes } = move("entities", {
      filters: [{ domain: "light" }],
      max: 0,
    });
    expect(cards).toEqual([card("list", { filters: [{ domain: "light" }] })]);
    expect(notes).toEqual(["max: 0 isn't used any more"]);
  });

  test("the light themes of the menu", () => {
    const names = {
      auto: "fibbers",
      "fibbers-light": "fibbers",
      "fibbers-global-light": "fibbers-global",
    };
    Object.entries(names).forEach(([theme, now]) => {
      const { cards, notes } = move("nav", { theme, tabs: [] });
      expect(cards).toEqual([card("nav", { theme: now, tabs: [] })]);
      expect(notes).toEqual([
        `theme: ${theme} is ${now} now: the cards are always dark`,
      ]);
    });
  });

  test("days that are only a word", () => {
    const { cards, notes } = move("scheduler", {
      time: "input_datetime.a",
      days: ["Mon", { entity: "input_boolean.tue", name: "Tue" }],
    });
    expect(cards[0].rows).toEqual([
      { entity: "input_datetime.a" },
      { entity: "input_boolean.tue", name: "Tue" },
    ]);
    expect(notes.join("\n")).toContain("the day Mon was only a word");
  });
});

describe("nothing goes in silence", () => {
  test("a stat with a text and a second line", () => {
    const tap = { action: "navigate", navigation_path: "/a" };
    const { cards, notes } = move("stat", {
      name: "Rent",
      value: 845,
      unit: "€",
      sub: "per month",
      tap_action: tap,
    });
    expect(cards).toEqual([
      card("list", {
        rows: [
          { name: "Rent", secondary: "845 €, per month", tap_action: tap },
        ],
      }),
    ]);
    expect(notes).toHaveLength(1);
  });

  test("a room without lamps says what its row can't have", () => {
    const { cards, notes } = move("room", {
      name: "Shed",
      entities: ["switch.a", "switch.b"],
      scenes: ["scene.x"],
      temperature_entity: "sensor.t",
    });
    expect(cards[0].rows).toEqual([
      { entity: "switch.a" },
      { entity: "switch.b" },
    ]);
    [
      "name: Shed",
      'scenes: ["scene.x"]',
      "temperature_entity: sensor.t",
    ].forEach((option) =>
      expect(notes).toContain(`${option} isn't used any more`),
    );
  });

  test("an empty target", () => {
    expect(
      move("master", { targets: { lights: null, switches: ["switch.a"] } })
        .cards[0].buttons,
    ).toEqual([{ targets: { lights: [], switches: ["switch.a"] } }]);
  });

  test("select: what a row doesn't have", () => {
    expect(
      says("select", { entity: "select.a", chips_max: 4, mode: "dropdown" }),
    ).toBe("chips_max: 4 isn't used any more");
    const { cards, notes } = move("select", {
      entity: "select.a",
      mode: "dropdown",
      header: false,
      icon: "mdi:radio",
    });
    expect(cards).toEqual([
      card("list", { rows: [{ entity: "select.a", icon: "mdi:radio" }] }),
    ]);
    expect(notes).toEqual([]);
    expect(
      says("select", { entity: "select.a", header: false, icon: "mdi:radio" }),
    ).toBe("icon: mdi:radio isn't used any more");
  });

  test("master without a second line, presence with a count", () => {
    expect(
      says("master", { subtitle: false, targets: { lights: ["light.a"] } }),
    ).toBe("subtitle: false isn't used any more");
    expect(says("presence", { title: false, count: true })).toBe(
      "count: true isn't used any more",
    );
  });

  test("chips: the action that worked is the one that stays", () => {
    const { cards } = move("chips", {
      chips: [{ action: { action: "toggle" }, tap_action: { action: "none" } }],
    });
    expect(cards[0].buttons).toEqual([{ tap_action: { action: "toggle" } }]);
  });

  test("a card that can't be read stays, and is said", () => {
    const old = card("chips");
    const { cards, notes } = migrateCard(old);
    expect(cards).toEqual([old]);
    expect(notes).toEqual([
      "stays as it was, move it by hand: chips isn't a list",
    ]);
  });
});

describe("cards in cards", () => {
  const toggle = card("toggle", { entity: "switch.a" });
  const row = card("list", { rows: [{ entity: "switch.a" }] });

  test("at any depth", () => {
    const { cards } = move("collapse", {
      title: "A",
      cards: [
        {
          type: "horizontal-stack",
          cards: [{ type: "grid", cards: [toggle] }],
        },
        { type: "conditional", card: toggle },
        null,
      ],
    });
    expect(cards.slice(1)).toEqual([
      { type: "horizontal-stack", cards: [{ type: "grid", cards: [row] }] },
      { type: "conditional", card: row },
    ]);
    expect(
      move("sheet", {
        id: "a",
        cards: [{ type: "horizontal-stack", cards: [toggle] }],
      }).notes.join(),
    ).toContain("fibbers-list");
  });

  test("who may see it goes for every card it becomes", () => {
    const admin = { condition: "user", users: ["a"] };
    const wide = { condition: "screen", media_query: "(min-width: 900px)" };
    const { cards } = move("collapse", {
      title: "Admin",
      visibility: [admin],
      cards: [{ ...toggle, visibility: [wide] }, { type: "clock" }],
    });
    expect(cards.map((c) => c.visibility)).toEqual([
      [admin],
      [admin, wide],
      [admin],
    ]);
  });
});

describe("a whole file", () => {
  const SETUP = readFileSync(
    `${import.meta.dir}/../scripts/fixtures/setup-3.yaml`,
    "utf8",
  );
  const OLD =
    /fibbers-(section|greeting|finance-title|back|chips|scene|master|select|rows|entities|toggle|datetime|presence|plan-links|backup|alert|collapse|alarm|scheduler|number|climate|room|light-(group|row|detail)|stat|graph|weather|sysmon|media|sheet)\b/;

  test("the views of the old setup: nothing old is left, and little to look at", () => {
    const { text, changes, notes } = migrateText(SETUP);
    expect(text).not.toMatch(OLD);
    expect(changes.length).toBeGreaterThan(40);
    // The speaker in the remote has no remote of its own.
    expect(notes.map((n) => n.text)).toEqual([
      "fibbers-select: icon: solar:soundwave-bold-duotone isn't used any more",
      "fibbers-remote: Speaker has no remote: it's a player under it now",
    ]);
    // Everything it is about is still there.
    const ids = (s: string): string[] =>
      [...new Set(s.match(/\b[a-z_]+\.[a-z0-9_]+\b/g) ?? [])].sort();
    expect(ids(text)).toEqual(ids(SETUP));
  });

  test("a second time changes nothing", () => {
    const { text } = migrateText(SETUP);
    const again = migrateText(text);
    expect(again.text).toBe(text);
    expect(again.changes).toEqual([]);
  });

  test("other cards, comments and tags stay", () => {
    const { text } = migrateText(`# my dashboard
views:
  - title: Home
    cards:
      # the clock
      - type: clock
        name: !secret clock
      - !include kitchen.yaml
      - type: conditional
        card:
          type: custom:fibbers-number
          entity: number.a
`);
    expect(text).toContain("# my dashboard");
    expect(text).toContain("# the clock");
    expect(text).toContain("!secret clock");
    expect(text).toContain("!include kitchen.yaml");
    expect(text).toContain("custom:fibbers-value");
  });

  test("a comment in a card that changes is in the report", () => {
    const { notes } = migrateText(`views:
  - title: Home
    cards:
      - type: custom:fibbers-number
        # only at night
        entity: number.a
`);
    expect(notes).toHaveLength(1);
    expect(notes[0].text).toContain("only at night");
    expect(notes[0].where).toBe("Home, card 1");
  });

  test("where there is room for one card, more go in a stack", () => {
    const { text } = migrateText(
      JSON.stringify({
        type: "conditional",
        card: card("collapse", { title: "A", cards: [{ type: "clock" }] }),
      }),
    );
    expect(JSON.parse(text).card).toEqual({
      type: "vertical-stack",
      cards: [
        card("title", { title: "A", variant: "part" }),
        { type: "clock" },
      ],
    });
  });

  test("an anchor that is used elsewhere still works", () => {
    const { text } = migrateText(`views:
  - title: A
    cards:
      - &tile
        type: custom:fibbers-number
        entity: number.a
  - title: B
    cards:
      - *tile
`);
    expect(text).toContain("&tile");
    expect(text).toContain("*tile");
    expect(text.match(/fibbers-value/g)).toHaveLength(1);
  });

  test("the way back and the title of the page are one card", () => {
    const { text } = migrateText(`views:
  - title: Alarm
    cards:
      - { type: custom:fibbers-back, fallback: /more }
      - { type: custom:fibbers-section, variant: page, label: Alarm clock }
`);
    expect(text.match(/fibbers-title/g)).toHaveLength(1);
    expect(text).toContain("Alarm clock");
    expect(text).toContain("back: /more");
  });

  test("a view with the light theme is said", () => {
    const { notes } = migrateText(
      "views:\n  - title: A\n    theme: fibbers-light\n",
    );
    expect(notes[0].text).toContain("fibbers-light");
  });

  test("the finance pages of the old README, with an anchor in a card", () => {
    const old = readFileSync(
      `${import.meta.dir}/../scripts/fixtures/finance-3.yaml`,
      "utf8",
    );
    const { text, notes } = migrateText(old);
    expect(text).not.toMatch(OLD);
    expect(notes).toEqual([]);
    expect(text.match(/examplebank_robin_balance/g)).toHaveLength(3);
    expect(migrateText(text).text).toBe(text);
  });

  test("an anchor in a card, used by a card of someone else", () => {
    const { text } = migrateText(`cards:
  - type: custom:fibbers-master
    targets: { lights: &lamps [light.a, light.b] }
  - { type: entities, entities: *lamps }
`);
    expect(parse(text).cards[1].entities).toEqual(["light.a", "light.b"]);
  });

  test("a card that takes over from another", () => {
    const { text } = migrateText(`cards:
  - &row { type: custom:fibbers-toggle, entity: switch.a }
  - <<: *row
    entity: switch.b
`);
    expect(parse(text).cards).toEqual([
      card("list", { rows: [{ entity: "switch.a" }] }),
      card("list", { rows: [{ entity: "switch.b" }] }),
    ]);
  });

  test("an anchor on a card that becomes more cards", () => {
    const { text } = migrateText(`cards:
  - &x { type: custom:fibbers-collapse, title: A, cards: [{ type: clock }] }
  - *x
`);
    expect(parse(text).cards).toHaveLength(4);
  });

  test("a way back with an anchor", () => {
    const { text } = migrateText(`cards:
  - &b { type: custom:fibbers-back, fallback: /more }
  - { type: custom:fibbers-section, variant: page, label: One }
  - *b
`);
    expect(parse(text, { merge: true }).cards).toHaveLength(3);
  });

  test("a way back for some people isn't put in the title for all", () => {
    const { text } = migrateText(`cards:
  - { type: custom:fibbers-back, visibility: [{ condition: user }] }
  - { type: custom:fibbers-section, variant: page, label: One }
`);
    expect(parse(text).cards).toHaveLength(2);
  });

  test("a file with one card", () => {
    const old = "type: custom:fibbers-toggle\nentity: switch.a\n";
    const row = card("list", { rows: [{ entity: "switch.a" }] });
    expect(parse(migrateText(old).text)).toEqual(row);
    expect(JSON.parse(migrateText(JSON.stringify(parse(old))).text)).toEqual(
      row,
    );
  });

  test("on and off keep their quotes, as Home Assistant's files need them", () => {
    const { text } = migrateText(`cards:
  - type: custom:fibbers-chips
    chips: [{ name: "yes", active_when: { entity: sun.sun, state: "on" } }]
  - type: custom:fibbers-entities
    filters: [{ state: "off" }]
    title: "12:30"
`);
    ["on", "off", "yes", "12:30"].forEach((word) =>
      expect(text).toContain(`"${word}"`),
    );
  });

  test("no is no", () => {
    const { text } = migrateText(`cards:
  - { type: custom:fibbers-media, entity: media_player.a, compact: no }
`);
    expect(parse(text).cards[0].compact).toBe(false);
  });

  test("numbers of others stay as they were written", () => {
    const { text } = migrateText(`cards:
  - { type: x, code: 0123, id: 12345678901234567890, size: 1.50 }
  - { type: custom:fibbers-number, entity: number.a }
`);
    expect(text).toContain("code: 0123,");
    expect(text).toContain("id: 12345678901234567890,");
    expect(text).toContain("size: 1.50 ");
  });

  test("a list from another file: that card stays, the rest moves", () => {
    const { text, notes } = migrateText(`views:
  - title: A
    cards:
      - type: custom:fibbers-chips
        chips: !include chips.yaml
      - type: custom:fibbers-collapse
        title: B
        cards: !include more.yaml
      - { type: custom:fibbers-number, entity: number.a }
`);
    expect(text).toContain("chips: !include chips.yaml");
    expect(text).toContain("cards: !include more.yaml");
    expect(text).toContain("custom:fibbers-value");
    expect(notes.map((n) => n.where)).toEqual(["A, card 1", "A, card 2"]);
    expect(notes[0].text).toContain("move it by hand");
  });

  test("a view with one card keeps one", () => {
    const { text } = migrateText(`views:
  - type: panel
    cards:
      - { type: custom:fibbers-collapse, title: A, cards: [{ type: clock }] }
`);
    const [view] = parse(text).views;
    expect(view.cards).toHaveLength(1);
    expect(view.cards[0].type).toBe("vertical-stack");
  });

  test("the comment above a sheet is in the report", () => {
    const { notes } = migrateText(`cards:
  - type: clock
  # the lamps of the hall
  - { type: custom:fibbers-sheet, id: hall, cards: [] }
`);
    expect(notes.map((n) => n.text).join()).toContain("the lamps of the hall");
  });

  test("the ends of the lines stay", () => {
    const { text } = migrateText(
      "cards:\r\n  - { type: custom:fibbers-number, entity: number.a }\r\n",
    );
    expect(text.replaceAll("\r\n", "")).not.toContain("\n");
  });

  test("numbers in JSON stay numbers", () => {
    const { text } = migrateText(
      '{"cards":[{"type":"gauge","max":20.0,"min":1e2},{"type":"custom:fibbers-section","label":"X"}]}',
    );
    expect(JSON.parse(text).cards[0]).toEqual({
      type: "gauge",
      max: 20,
      min: 100,
    });
  });

  test("what comes from another file or a secret goes along", () => {
    const { text, notes } = migrateText(`cards:
  - { type: custom:fibbers-rows, rows: !include rows.yaml }
  - { type: custom:fibbers-entities, filters: !include filters.yaml }
  - { type: custom:fibbers-master, targets: !include targets.yaml }
  - { type: custom:fibbers-room, name: A, entities: !include lamps.yaml }
  - { type: custom:fibbers-light-row, entity: !secret lamp }
  - { type: custom:fibbers-number, entity: number.a, visibility: !include who.yaml }
`);
    ["rows", "filters", "targets", "lamps", "who"].forEach((name) =>
      expect(text).toContain(`!include ${name}.yaml`),
    );
    expect(text.match(/fibbers-light\b/g)).toHaveLength(2);
    expect(text).toContain("entity: !secret lamp");
    expect(notes).toEqual([]);
  });

  test("a remote with its devices in another file stays, and is said", () => {
    const old = `cards:
  - { type: custom:fibbers-remote, devices: !include devices.yaml }
`;
    const { text, notes } = migrateText(old);
    expect(text).toBe(old);
    expect(notes[0].text).toContain("move it by hand");
  });

  test("a plain no stays plain, also in a card that changes", () => {
    const { text } = migrateText(`cards:
  - { type: custom:fibbers-toggle, entity: switch.a, confirm: no }
  - { type: custom:fibbers-nav, theme: auto, more_info: no, tabs: [] }
  - type: custom:fibbers-collapse
    title: A
    cards:
      - { type: entities, show_header_toggle: no, code: 0123, name: "no" }
`);
    expect(text).toContain("confirm: no");
    expect(text).toContain("more_info: no");
    expect(text).toContain("show_header_toggle: no");
    expect(text).toContain("code: 0123");
    expect(text).toContain('name: "no"');
  });

  test("the same word in two ways in one card", () => {
    const { text } = migrateText(`cards:
  - type: custom:fibbers-chips
    chips:
      - { name: A, active_when: { entity: sun.sun, state: "on" } }
      - { name: B, active_when: { entity: sun.sun, state: on } }
  - type: custom:fibbers-collapse
    title: A
    cards:
      - { type: x, list: [on, "on", 1.0, "1.0", 1] }
`);
    const states = [...text.matchAll(/state: ("?on"?)/g)].map((m) => m[1]);
    expect(states).toEqual(['"on"', "on"]);
    expect(text.replace(/\s+/g, " ")).toMatch(
      /list: (\[ )?(- )?on,? (- )?"on",? (- )?1\.0,? (- )?"1\.0",? (- )?1\b/,
    );
  });

  test("names that need their quotes keep them", () => {
    const { text } = migrateText(`cards:
  - type: custom:fibbers-collapse
    title: A
    cards:
      - type: custom:state-switch
        states: { "on": 1, "12:30": 2, 3: 4, plain: 5 }
  - type: custom:fibbers-remote
    entity: remote.a
    icon: mdi:tv
    commands: { "on": KEY_ON, home: KEY_HOME }
`);
    ['"on": 1', '"12:30": 2', "3: 4", "plain: 5", '"on": KEY_ON'].forEach(
      (pair) => expect(text).toContain(pair),
    );
  });

  test("a large dashboard with many anchors takes no minutes", () => {
    const view = `  - title: A
    cards:
${"      - { type: tile, entity: light.a, visibility: *v }\n".repeat(400)}      - { type: custom:fibbers-section, label: A, visibility: *v }
`;
    const started = performance.now();
    migrateText(`x: &v [{ condition: user }]
views:
${view.repeat(12)}`);
    expect(performance.now() - started).toBeLessThan(4000);
  });

  test("an anchor that is used very often", () => {
    const tile = "  - { type: tile, visibility: *v }\n".repeat(150);
    const { text } = migrateText(`cards:
  - { type: tile, visibility: &v [{ condition: user }] }
${tile}  - { type: custom:fibbers-section, label: A }
`);
    expect(text).toContain("fibbers-title");
    expect(text.match(/\*v/g)).toHaveLength(150);
  });

  test("the title for some people doesn't take the way back of all", () => {
    const { text } = migrateText(`cards:
  - { type: custom:fibbers-back, fallback: /a }
  - { type: custom:fibbers-section, variant: page, label: A, visibility: [{ condition: user }] }
`);
    expect(parse(text).cards).toHaveLength(2);
  });

  test("a way back that is used on two pages has the title of each", () => {
    const { text } = migrateText(`views:
  - { title: One, cards: [&b { type: custom:fibbers-back, fallback: /a }] }
  - { title: Two, cards: [*b] }
`);
    const { views } = parse(text);
    expect(views.map((v: { cards: Card[] }) => v.cards[0].title)).toEqual([
      "One",
      "Two",
    ]);
  });

  test("a card of someone else that takes over from an old card", () => {
    const { text } = migrateText(`cards:
  - &r { type: custom:fibbers-toggle, entity: switch.c, name: C }
  - { <<: *r, type: tile, color: red }
`);
    expect(parse(text).cards[1]).toEqual({
      type: "tile",
      entity: "switch.c",
      name: "C",
      color: "red",
    });
  });

  test("the first of a merge list wins, and its comment is said", () => {
    const { text, notes } = migrateText(`cards:
  - &a { type: tile, entity: switch.a }
  - &b { type: tile, entity: switch.b, name: B }
  - <<: [*a, *b] # both
    type: custom:fibbers-toggle
`);
    expect(parse(text).cards[2]).toEqual(
      card("list", { rows: [{ entity: "switch.a", name: "B" }] }),
    );
    expect(notes.map((n) => n.text).join()).toContain("both");
  });

  test("dates and other words that aren't a text get quotes", () => {
    const words = ["2031-03-03", "1:30.5", "0b11", "1_000.5", "=", "a\tb"];
    const { text } = migrateText(
      JSON.stringify({
        cards: words.map((label) => card("section", { label })),
      }).replace("{", "# yaml\n{"),
    );
    words.forEach((word) =>
      expect(text).toContain(`title: ${JSON.stringify(word)}`),
    );
  });

  test("text that isn't a dashboard is refused", () => {
    expect(() => migrateText("views: [")).toThrow();
  });
});
