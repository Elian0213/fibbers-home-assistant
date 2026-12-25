import { afterEach, beforeAll, expect, jest, test } from "bun:test";

import type { ReactiveControllerHost } from "lit";

import type { HassEntity } from "@/types/home-assistant";

// The stylesheet of the message asks for these when it loads; bun has no document.
beforeAll(() => {
  Object.assign(globalThis, {
    Document: function Document() {},
    CSSStyleSheet: function CSSStyleSheet() {},
  });
});
afterEach(() => {
  jest.useRealTimers();
});

const host = {
  addController() {},
  removeController() {},
  requestUpdate() {},
  updateComplete: Promise.resolve(true),
} as ReactiveControllerHost;

/** A lamp that is off, what was asked of it and how often it was said that it failed. */
const make = async (
  answer: () => Promise<unknown> | void = () => new Promise(() => {}),
) => {
  const { Toggle } = await import("./switch");
  const lamp = { on: false, asked: [] as boolean[], failed: 0 };
  const toggle = new Toggle(host, {
    name: () => "Hall",
    current: () => lamp.on,
    set: (on) => {
      lamp.asked.push(on);
      return answer();
    },
    failed: () => {
      lamp.failed += 1;
    },
  });
  return { lamp, toggle, shown: () => [toggle.on, toggle.busy] };
};

test("it moves at once and is busy until the lamp says so itself", async () => {
  const { lamp, toggle, shown } = await make();
  toggle.press();
  expect(shown()).toEqual([true, true]);
  lamp.on = true;
  toggle.hostUpdate();
  expect(shown()).toEqual([true, false]);
  expect([lamp.asked, lamp.failed]).toEqual([[true], 0]);
});

test("another tap while busy asks nothing", async () => {
  const { lamp, toggle } = await make();
  toggle.press();
  toggle.press();
  expect(lamp.asked).toEqual([true]);
});

test("without an answer it goes back after a few seconds, and says so once", async () => {
  jest.useFakeTimers();
  const { lamp, toggle, shown } = await make(() => Promise.resolve());
  toggle.press();
  jest.advanceTimersByTime(4900);
  expect(shown()).toEqual([true, true]);
  jest.advanceTimersByTime(200);
  expect(shown()).toEqual([false, false]);
  expect(lamp.failed).toBe(1);
  toggle.press();
  expect(lamp.asked).toEqual([true, true]);
});

test.each([
  ["refuses", () => Promise.reject(new Error("no"))],
  [
    "throws",
    () => {
      throw new Error("no");
    },
  ],
])("when Home Assistant %s it goes back at once", async (_, answer) => {
  const { lamp, toggle, shown } = await make(answer);
  toggle.press();
  await Bun.sleep(0);
  expect(shown()).toEqual([false, false]);
  expect(lamp.failed).toBe(1);
});

test("a refusal that comes too late leaves the next one alone", async () => {
  jest.useFakeTimers();
  const refuse: (() => void)[] = [];
  const { lamp, toggle, shown } = await make(
    () =>
      new Promise((_, reject) => {
        refuse.push(() => reject(new Error("no")));
      }),
  );
  toggle.press();
  jest.advanceTimersByTime(5100);
  toggle.press();
  refuse[0]();
  await Promise.resolve();
  await Promise.resolve();
  expect(shown()).toEqual([true, true]);
  expect(lamp.failed).toBe(1);
});

test("a card that is gone says nothing any more", async () => {
  jest.useFakeTimers();
  const { lamp, toggle } = await make();
  toggle.press();
  toggle.hostDisconnected();
  jest.advanceTimersByTime(6000);
  expect([lamp.failed, toggle.busy]).toEqual([0, false]);
});

/** The switches of a card with these states, and what it asked. */
const card = async (states: Record<string, string>, ask?: () => boolean) => {
  const { entityToggles } = await import("./switch");
  const asked: unknown[] = [];
  const hass = {
    states: {} as Record<string, HassEntity>,
    callService: async (...call: unknown[]) => {
      asked.push(call);
    },
  };
  const set = (id: string, state: string): void => {
    hass.states = {
      ...hass.states,
      [id]: { entity_id: id, state, attributes: {} } as never,
    };
  };
  Object.entries(states).forEach(([id, state]) => set(id, state));
  const toggles = entityToggles(Object.assign(host, { hass }) as never, {
    ask,
  });
  return { asked, set, toggles };
};

test("each entity has a switch of its own, that asks what it always asked", async () => {
  const { asked, toggles } = await card({
    "switch.fan": "off",
    "switch.pump": "on",
  });
  const fan = toggles("switch.fan", "Fan");
  expect([fan.on, toggles("switch.pump", "Pump").on]).toEqual([false, true]);
  expect(toggles("switch.fan", "Fan")).toBe(fan);
  fan.press();
  expect(asked).toEqual([
    ["homeassistant", "toggle", { entity_id: "switch.fan" }],
  ]);
  expect([fan.on, toggles("switch.pump", "Pump").busy]).toEqual([true, false]);
  fan.hostDisconnected();
});

test("nothing happens until the question is answered with yes", async () => {
  let yes = false;
  const { asked, toggles } = await card({ "switch.fan": "off" }, () => yes);
  const fan = toggles("switch.fan", "Fan");
  fan.press();
  expect([fan.busy, asked.length]).toEqual([false, 0]);
  yes = true;
  fan.press();
  expect([fan.busy, asked.length]).toEqual([true, 1]);
  fan.hostDisconnected();
});

// A cover never gets "on", and a script is off again before anybody sees it.
test.each([
  ["cover.blind", "closed", "opening"],
  ["script.night", "off", "off"],
  ["switch.fan", "off", "unavailable"],
])("%s: any new state is its answer", async (id, before, after) => {
  const { set, toggles } = await card({ [id]: before });
  const it = toggles(id, "It");
  it.press();
  it.hostUpdate();
  expect(it.busy).toBe(true);
  set(id, after);
  it.hostUpdate();
  expect([it.on, it.busy]).toEqual([false, false]);
});
