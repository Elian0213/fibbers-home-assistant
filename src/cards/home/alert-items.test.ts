import { describe, expect, test } from "bun:test";

import type { HassEntity } from "@/types/home-assistant";
import {
  byKind,
  excludePattern,
  findItems,
  kindsOf,
  type AlertSource,
} from "./alert-items";

const NOW = Date.parse("2031-03-03T20:00:00Z");

const source = (
  states: Record<string, [string, Record<string, unknown>?]>,
  rest: Partial<AlertSource> = {},
): AlertSource => ({
  states: Object.fromEntries(
    Object.entries(states).map(([entity_id, [state, attributes = {}]]) => [
      entity_id,
      { entity_id, state, attributes } as unknown as HassEntity,
    ]),
  ),
  ...rest,
});

const HOME = source(
  {
    "sensor.dimmer_switch_battery": [
      "1",
      { device_class: "battery", friendly_name: "Dimmer switch Battery" },
    ],
    "sensor.hall_sensor_battery": ["64", { device_class: "battery" }],
    "sensor.old_remote_battery": ["unknown", { device_class: "battery" }],
    "light.bedroom_lamp": ["unavailable", { friendly_name: "Bedroom lamp" }],
    "light.hall": ["off", { friendly_name: "Hall" }],
    "light.kitchen": ["unknown", { friendly_name: "Kitchen" }],
    "update.home_assistant_core": ["on", { title: "Home Assistant" }],
    "update.radio": ["on", { friendly_name: "Radio" }],
    "update.lamp_firmware": ["off"],
    "sensor.last_backup": ["2031-03-02T04:50:00Z", { friendly_name: "Backup" }],
  },
  {
    entities: {
      "sensor.dimmer_switch_battery": { device_id: "dimmer" },
      "light.bedroom_lamp": { device_id: null },
    },
    devices: { dimmer: { name: "Dimmer", name_by_user: "Dimmer switch" } },
  },
);

describe("findItems", () => {
  test("a battery under the limit, with the name and the id of its device", () => {
    expect(findItems(HOME, [{ type: "low_battery", below: 20 }], NOW)).toEqual([
      {
        kind: "battery",
        entity: "sensor.dimmer_switch_battery",
        name: "Dimmer switch",
        n: 1,
        device: "dimmer",
      },
    ]);
  });

  test("without a limit a battery is low under 20%", () => {
    const at = (state: string) =>
      findItems(
        source({ "sensor.b": [state, { device_class: "battery" }] }),
        [{ type: "low_battery" }],
        NOW,
      ).length;
    expect([at("19"), at("20")]).toEqual([1, 0]);
  });

  test("a battery without a device has the name of its sensor", () => {
    const [item] = findItems(
      { states: HOME.states },
      [{ type: "low_battery" }],
      NOW,
    );
    expect(item.name).toBe("Dimmer switch Battery");
    expect(item.device).toBeUndefined();
  });

  test("every lamp that doesn't answer is an item of its own", () => {
    const items = findItems(HOME, [{ type: "unavailable_lights" }], NOW);
    expect(items.map((i) => [i.kind, i.name])).toEqual([
      ["lamp", "Bedroom lamp"],
      ["lamp", "Kitchen"],
    ]);
    expect(items[0].device).toBeUndefined();
  });

  test("exclude takes ids, exclude_pattern ids and names", () => {
    const names = (check: object) =>
      findItems(HOME, [{ type: "unavailable_lights", ...check }], NOW).map(
        (i) => i.name,
      );
    expect(names({ exclude: ["light.kitchen"] })).toEqual(["Bedroom lamp"]);
    expect(names({ exclude_pattern: "bedroom LAMP" })).toEqual(["Kitchen"]);
    expect(names({ exclude_pattern: "^light\\.k" })).toEqual(["Bedroom lamp"]);
  });

  test("all updates are one item, named after the first", () => {
    expect(findItems(HOME, [{ type: "updates" }], NOW)).toEqual([
      {
        kind: "updates",
        entity: "update.home_assistant_core",
        name: "Home Assistant",
        n: 2,
      },
    ]);
  });

  test("a backup older than the limit, in hours", () => {
    const check = { type: "backup_age", entity: "sensor.last_backup" };
    expect(findItems(HOME, [check], NOW)).toEqual([
      { kind: "backup", entity: "sensor.last_backup", name: "Backup", n: 39 },
    ]);
    expect(findItems(HOME, [{ ...check, max_hours: 48 }], NOW)).toEqual([]);
    expect(
      findItems(HOME, [{ ...check, entity: "sensor.nothing" }], NOW),
    ).toEqual([]);
  });

  test("the order of the checks, and for the window batteries, lamps, updates", () => {
    const items = findItems(
      HOME,
      [
        { type: "updates" },
        { type: "something_else" },
        { type: "low_battery" },
        { type: "unavailable_lights" },
      ],
      NOW,
    );
    expect(items.map((i) => i.kind)).toEqual([
      "updates",
      "battery",
      "lamp",
      "lamp",
    ]);
    expect(byKind(items).map((i) => i.name)).toEqual([
      "Dimmer switch",
      "Bedroom lamp",
      "Kitchen",
      "Home Assistant",
    ]);
    expect(kindsOf(byKind(items))).toEqual(["battery", "lamp", "updates"]);
  });

  test("nothing wrong: nothing found", () => {
    const fine = source({
      "light.hall": ["on"],
      "update.radio": ["off"],
      "sensor.b": ["80", { device_class: "battery" }],
    });
    expect(
      findItems(
        fine,
        [
          { type: "unavailable_lights" },
          { type: "low_battery" },
          { type: "updates" },
        ],
        NOW,
      ),
    ).toEqual([]);
  });
});

describe("excludePattern", () => {
  test("a wrong pattern says which one", () => {
    expect(() => excludePattern({ exclude_pattern: "(" })).toThrow(
      'invalid exclude_pattern "("',
    );
  });

  test("no pattern, no regex", () => {
    expect(excludePattern({ type: "updates" })).toBeUndefined();
  });
});
