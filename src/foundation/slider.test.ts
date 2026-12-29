import { expect, spyOn, test } from "bun:test";

import type { ReactiveControllerHost } from "lit";
import { inside, type Range, SlideBar } from "./slider";

const host = {
  addController() {},
  removeController() {},
  requestUpdate() {},
  updateComplete: Promise.resolve(true),
} as ReactiveControllerHost;

// A bar 200 px wide from x = 0; without setPointerCapture there is nothing to capture.
const bar = { getBoundingClientRect: () => ({ left: 0, width: 200 }) };
const at = (x: number, y = 0, pointerType = "touch"): PointerEvent =>
  ({
    pointerId: 1,
    clientX: x,
    clientY: y,
    pointerType,
    currentTarget: bar,
  }) as unknown as PointerEvent;

const key = (name: string): KeyboardEvent & { stopped: boolean } => {
  const e = {
    key: name,
    stopped: false,
    preventDefault() {
      e.stopped = true;
    },
  };
  return e as unknown as KeyboardEvent & { stopped: boolean };
};

/** A slider at 50, and what it sends. */
const make = ({
  keyStep,
  ...range
}: Partial<Range> & { keyStep?: number } = {}) => {
  const sent: number[] = [];
  const lamp = { level: 50 };
  const slide = new SlideBar(host, {
    range: () => ({ min: 0, max: 100, step: 1, ...range }),
    keyStep,
    current: () => lamp.level,
    commit: (v) => {
      sent.push(v);
    },
  });
  return { sent, slide, lamp, range, shown: () => slide.value };
};

test("a sideways drag goes on from where it was, wherever the finger landed", () => {
  const { sent, slide, shown } = make();
  slide.pointer.down(at(20));
  expect(shown()).toBe(50);
  slide.pointer.move(at(60));
  expect(shown()).toBe(70);
  slide.pointer.up(at(60));
  expect(sent).toEqual([70]);
  expect(shown()).toBe(70); // until the lamp says so itself
});

test("a tap sets the place that was tapped", () => {
  const { sent, slide } = make();
  slide.pointer.down(at(160));
  slide.pointer.up(at(161));
  expect(sent).toEqual([81]);
});

test("scrolling the page over it changes nothing", () => {
  const { sent, slide, shown } = make();
  slide.pointer.down(at(100));
  slide.pointer.move(at(103, 20));
  slide.pointer.move(at(160, 60)); // sideways later on is still the same scroll
  expect(shown()).toBe(50);
  slide.pointer.up(at(160, 60));
  slide.pointer.down(at(100));
  slide.pointer.cancel(at(100, 9)); // the browser took it over for a scroll
  expect(sent).toEqual([]);
  expect(shown()).toBe(50);
});

test("a mouse may wander up and down while dragging", () => {
  const { sent, slide } = make();
  slide.pointer.down(at(100, 0, "mouse"));
  slide.pointer.move(at(101, 30, "mouse"));
  slide.pointer.move(at(140, 30, "mouse"));
  slide.pointer.up(at(140, 30, "mouse"));
  expect(sent).toEqual([51, 70]);
});

test("a drag that is broken off puts the lamp back as it was", async () => {
  const { sent, slide, shown } = make();
  slide.pointer.down(at(100));
  slide.pointer.move(at(140));
  slide.pointer.move(at(160));
  slide.pointer.cancel(at(160));
  expect(shown()).toBe(50);
  await Bun.sleep(400); // what was on its way isn't sent afterwards
  expect(sent).toEqual([70, 50]);
});

test("a finger that lifts somewhere else was no tap", () => {
  const { sent, slide } = make();
  slide.pointer.down(at(100));
  slide.pointer.up(at(100, 30));
  expect(sent).toEqual([]);
});

test("a drag sends a few values per second, and always the last one", async () => {
  const { sent, slide } = make();
  slide.pointer.down(at(0));
  const from = Date.now();
  let x = 0;
  while (Date.now() - from < 1000) {
    x += 1;
    slide.pointer.move(at(Math.min(x + 4, 90)));
    // eslint-disable-next-line no-await-in-loop -- a finger that moves on and on
    await Bun.sleep(10);
  }
  expect(sent.length).toBeGreaterThanOrEqual(3);
  expect(sent.length).toBeLessThanOrEqual(4);
  slide.pointer.move(at(96));
  slide.pointer.up(at(96));
  expect(sent.at(-1)).toBe(98);
});

test("a held key does too", async () => {
  const { sent, slide } = make();
  for (let n = 0; n < 8; n += 1) slide.key(key("ArrowRight"));
  expect(sent).toEqual([51]);
  await Bun.sleep(400);
  expect(sent).toEqual([51, 58]);
});

test("the same value again is sent when the lamp changed in between", () => {
  const { sent, slide, lamp } = make();
  const clock = spyOn(performance, "now").mockReturnValue(1000);
  slide.key(key("End"));
  lamp.level = 100;
  slide.settle();
  lamp.level = 30;
  clock.mockReturnValue(1400);
  slide.key(key("End"));
  clock.mockRestore();
  expect(sent).toEqual([100, 100]);
});

test("a window that closes right after a key still sends it", () => {
  const { sent, slide } = make();
  slide.key(key("ArrowRight"));
  slide.key(key("ArrowRight"));
  slide.hostDisconnected();
  expect(sent).toEqual([51, 52]);
});

test("a second finger is ignored", () => {
  const { slide, shown } = make();
  const second = { ...at(190), pointerId: 2 } as PointerEvent;
  slide.pointer.down(at(100));
  slide.pointer.down(second);
  slide.pointer.move(second);
  expect(shown()).toBe(50);
});

test("steps and limits hold for a drag and for the keys", () => {
  const { sent, slide, shown } = make({ min: 5, max: 60, step: 5 });
  slide.pointer.down(at(100));
  slide.pointer.move(at(111)); // 50 + 3.03
  expect(shown()).toBe(55);
  slide.pointer.up(at(200));
  expect(sent).toEqual([55, 60]);
});

test.each([
  ["ArrowRight", 55],
  ["ArrowUp", 55],
  ["ArrowLeft", 45],
  ["ArrowDown", 45],
  ["PageUp", 60],
  ["PageDown", 40],
  ["Home", 0],
  ["End", 100],
])("%s goes to %i", (name, to) => {
  const { slide, shown } = make({ step: 5 });
  const e = key(name);
  slide.key(e);
  expect([shown(), e.stopped]).toEqual([to, true]);
});

test("Tab is left to the browser", () => {
  const { slide, shown } = make();
  const e = key("Tab");
  slide.key(e);
  expect([shown(), e.stopped]).toEqual([50, false]);
});

test("the number is beside the filled part under a quarter", () => {
  expect([0, 10, 24.4, 25, 57, 100].map(inside)).toEqual([
    false,
    false,
    false,
    true,
    true,
    true,
  ]);
});

test("a held key keeps stepping while the lamp hasn't answered", () => {
  const { slide, shown } = make();
  slide.key(key("ArrowRight"));
  slide.key(key("ArrowRight"));
  expect(shown()).toBe(52);
});

test("the limits are those of now", () => {
  const { sent, slide, range } = make({ max: 60 });
  range.max = 80;
  slide.key(key("End"));
  expect(sent).toEqual([80]);
});

test("the keys can take larger steps than a finger", () => {
  const { sent, slide } = make({ keyStep: 5 });
  slide.key(key("ArrowRight"));
  slide.pointer.down(at(114));
  slide.pointer.up(at(114));
  expect(sent).toEqual([55, 57]);
});

test("for another lamp what was on its way goes first, and its value counts", () => {
  const { sent, slide, shown } = make();
  slide.key(key("ArrowRight"));
  slide.key(key("ArrowRight"));
  slide.settle();
  expect(sent).toEqual([51, 52]);
  expect(shown()).toBe(50);
});

/** A slider at 50 whose lamp refuses, each time when it's told to. */
const refusing = () => {
  const refuse: (() => void)[] = [];
  const slide = new SlideBar(host, {
    current: () => 50,
    commit: () =>
      new Promise((_, no) => {
        refuse.push(() => no(new Error("no")));
      }),
  });
  const answer = async (i: number): Promise<void> => {
    refuse[i]();
    await Bun.sleep(0);
  };
  return { slide, answer };
};

test("refused, it goes back at once: by a button as well as by a key", async () => {
  const { slide, answer } = refusing();
  slide.set(55);
  expect(slide.value).toBe(55);
  await answer(0);
  expect(slide.value).toBe(50);
  slide.key(key("ArrowRight"));
  await answer(1);
  expect(slide.value).toBe(50);
});

test("a refusal of an older value leaves the newer one", async () => {
  const { slide, answer } = refusing();
  slide.set(55);
  slide.set(60);
  await answer(0);
  expect(slide.value).toBe(60);
});

test("a refusal while a key is held leaves the value that still has to go", async () => {
  const { slide, answer } = refusing();
  slide.key(key("ArrowRight"));
  slide.key(key("ArrowRight"));
  await answer(0);
  expect(slide.value).toBe(52);
  slide.settle();
});
