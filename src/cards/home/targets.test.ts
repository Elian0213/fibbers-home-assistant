import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import {
  activeOf,
  activeWords,
  targetsProblem,
  turnOff,
  type Targets,
  undoId,
} from "./targets";

type Call = [string, string, Record<string, unknown>];

const home = (states: Record<string, string>, calls: Call[] = []) =>
  ({
    locale: { language: "en" },
    states: Object.fromEntries(
      Object.entries(states).map(([entity_id, state]) => [
        entity_id,
        {
          entity_id,
          state,
          attributes: { friendly_name: entity_id.split(".")[1] },
        },
      ]),
    ),
    callService: async (...call: Call) => {
      calls.push(call);
    },
  }) as unknown as HomeAssistant;

const ALL: Targets = {
  lights: ["light.a", "light.b", "light.gone"],
  media_off: ["media_player.tv", "media_player.box"],
  media_stop: ["media_player.radio"],
  switches: ["switch.fan"],
};
const STATES = {
  "light.a": "on",
  "light.b": "off",
  "media_player.tv": "standby",
  "media_player.box": "paused",
  "media_player.radio": "playing",
  "switch.fan": "on",
};

describe("activeOf", () => {
  test("only what is on, with standby and a missing lamp as off", () => {
    expect(activeOf(home(STATES), ALL)).toEqual({
      lights: ["light.a"],
      media_off: ["media_player.box"],
      media_stop: ["media_player.radio"],
      switches: ["switch.fan"],
    });
  });

  test("a player that can only stop is off when it's paused", () => {
    const paused = home({ ...STATES, "media_player.radio": "paused" });
    expect(activeOf(paused, ALL).media_stop).toEqual([]);
  });

  test("an offline one is not on", () => {
    const hass = home({ ...STATES, "media_player.box": "unavailable" });
    expect(activeOf(hass, ALL).media_off).toEqual([]);
  });
});

test("the words count the lamps and name the rest", () => {
  const hass = home(STATES);
  expect(activeWords(hass, activeOf(hass, ALL))).toBe(
    "1 lamp, box, radio, fan",
  );
  const off = home({ "light.a": "off" });
  expect(activeWords(off, activeOf(off, ALL))).toBe(
    "Everything is already off",
  );
});

test("the way back is made before anything goes off", async () => {
  const calls: Call[] = [];
  const hass = home(STATES, calls);
  await turnOff(hass, activeOf(hass, ALL), "undo");
  expect(calls[0]).toEqual([
    "scene",
    "create",
    {
      scene_id: "undo",
      snapshot_entities: [
        "light.a",
        "media_player.box",
        "media_player.radio",
        "switch.fan",
      ],
    },
  ]);
  expect(
    calls.slice(1).map(([domain, service]) => `${domain}.${service}`),
  ).toEqual([
    "light.turn_off",
    "media_player.turn_off",
    "media_player.media_stop",
    "switch.turn_off",
  ]);
});

test("no way back: it still goes off, and says there is none", async () => {
  const calls: Call[] = [];
  const hass = home(STATES, calls);
  const { callService } = hass;
  hass.callService = async (...call) => {
    if (call[0] === "scene") throw new Error("refused");
    return callService(...call);
  };
  expect(await turnOff(hass, activeOf(hass, ALL), "undo")).toBe(false);
  expect(calls.map(([domain]) => domain)).toContain("light");
});

test.each([
  ["Everything off!", "fibbers_undo_everything_off_1"],
  ["Één tik uit", "fibbers_undo_een_tik_uit_1"],
  ["(TV)", "fibbers_undo_tv_1"],
  ["全部", "fibbers_undo_1"],
])("the scene of %p has an id Home Assistant takes", (name, id) => {
  expect(undoId(name, 1)).toBe(id);
});

test("targets that aren't lists are a mistake in the config", () => {
  expect(targetsProblem({ lights: "light.a" } as never)).toContain("lights");
  expect(targetsProblem({ lights: ["light.a"] })).toBeUndefined();
});
