import { afterEach, beforeAll, expect, jest, test } from "bun:test";

import type { ReactiveControllerHost } from "lit";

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
