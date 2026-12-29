import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import { LightWheel } from "./light-wheel";

type Call = [string, Record<string, unknown>];

const COLOR = ["color_temp", "hs"];
const WHITE = ["color_temp"];
const lamp = (state: string, modes: string[], attributes = {}) => ({
  state,
  attributes: {
    supported_color_modes: modes,
    min_color_temp_kelvin: 2200,
    max_color_temp_kelvin: 6500,
    ...attributes,
  },
});
const white = (k: number) => ({
  color_mode: "color_temp",
  color_temp_kelvin: k,
});
const color = (h: number, s: number) => ({
  color_mode: "hs",
  hs_color: [h, s],
});

function make(states: Record<string, ReturnType<typeof lamp>>) {
  const calls: Call[] = [];
  const wheel = new LightWheel({
    hass: { states } as unknown as HomeAssistant,
    targets: () => Object.keys(states),
    call: (data, id) => calls.push([id, data]),
    addController: () => {},
    removeController: () => {},
    requestUpdate: () => {},
    updateComplete: Promise.resolve(true),
  });
  // A wheel of 200 px; x and y in percent.
  const at = (x: number, y: number) =>
    ({
      clientX: x * 2,
      clientY: y * 2,
      pointerId: 1,
      button: 0,
      isPrimary: true,
      pointerType: "mouse",
      preventDefault: () => {},
      currentTarget: {
        getBoundingClientRect: () => ({
          left: 0,
          top: 0,
          width: 200,
          height: 200,
        }),
        setPointerCapture: () => {},
        releasePointerCapture: () => {},
        hasPointerCapture: () => true,
      },
    }) as unknown as PointerEvent;
  const drag = (from: [number, number], to: [number, number]) => {
    wheel.drag.down(at(...from));
    wheel.drag.move(at(...to));
    wheel.drag.up(at(...to));
  };
  const key = (name: string, shiftKey = false) =>
    wheel.key({
      key: name,
      shiftKey,
      preventDefault: () => {},
    } as KeyboardEvent);
  return { wheel, calls, drag, key, at };
}

describe("which wheel", () => {
  test("a color lamp has the ring, a white one only white, the rest none", () => {
    expect(make({ "light.a": lamp("on", COLOR) }).wheel.kind).toBe("color");
    expect(make({ "light.a": lamp("on", WHITE) }).wheel.kind).toBe("white");
    expect(make({ "light.a": lamp("on", ["brightness"]) }).wheel.kind).toBe(
      null,
    );
  });
});

describe("markers", () => {
  test("lamps with the same color share one, a lamp that is off has none", () => {
    const { wheel } = make({
      "light.a": lamp("on", COLOR, white(2700)),
      "light.b": lamp("on", COLOR, white(2720)),
      "light.c": lamp("on", COLOR, color(200, 90)),
      "light.d": lamp("off", COLOR),
    });
    expect(wheel.markers().map((m) => m.lamps)).toEqual([
      ["light.a", "light.b"],
      ["light.c"],
    ]);
  });

  test("white is in the middle, a color on the ring", () => {
    const { wheel } = make({
      "light.a": lamp("on", COLOR, white(4000)),
      "light.b": lamp("on", COLOR, color(90, 100)),
    });
    const [a, b] = wheel.markers();
    expect(a.y).toBe(50);
    expect(Math.abs(a.x - 50)).toBeLessThan(17);
    expect(b.x).toBeCloseTo(97, 0);
  });
});

describe("a drag", () => {
  test("from the white middle to the ring gives a color", () => {
    const { calls, drag } = make({ "light.a": lamp("on", COLOR, white(4000)) });
    drag([48, 50], [97, 50]);
    expect(calls.at(-1)).toEqual(["light.a", { hs_color: [90, 100] }]);
  });

  test("from the ring to the middle gives white", () => {
    const { calls, drag } = make({
      "light.a": lamp("on", COLOR, color(90, 100)),
    });
    drag([97, 50], [33, 50]);
    expect(calls.at(-1)).toEqual(["light.a", { color_temp_kelvin: 2200 }]);
  });

  test("moves only the lamps of the nearest marker", () => {
    const { calls, drag } = make({
      "light.a": lamp("on", COLOR, color(90, 100)),
      "light.b": lamp("on", COLOR, color(270, 100)),
    });
    drag([96, 50], [50, 3]);
    expect(new Set(calls.map(([id]) => id))).toEqual(new Set(["light.a"]));
  });

  test("dropped on another marker it takes exactly that color", () => {
    const { calls, drag } = make({
      "light.a": lamp("on", COLOR, color(90, 100)),
      "light.b": lamp("on", COLOR, color(0, 98)),
    });
    drag([97, 50], [51, 4]);
    expect(calls.at(-1)).toEqual(["light.a", { hs_color: [0, 98] }]);
  });

  test("a white lamp uses the whole wheel, within its own limits", () => {
    const { calls, drag } = make({ "light.a": lamp("on", WHITE, white(2900)) });
    drag([25, 50], [99, 20]);
    expect(calls.at(-1)).toEqual(["light.a", { color_temp_kelvin: 6500 }]);
  });

  test("on a wheel that's off it turns the lamps on, in that color", () => {
    const { calls, drag } = make({
      "light.a": lamp("off", COLOR),
      "light.b": lamp("unavailable", COLOR),
    });
    drag([97, 50], [97, 50]);
    expect(calls.at(-1)).toEqual(["light.a", { hs_color: [90, 100] }]);
    expect(calls.map(([id]) => id)).not.toContain("light.b");
  });
});

describe("the arrow keys", () => {
  test("change white by 100 K, and by 500 with Shift", () => {
    const { calls, key } = make({ "light.a": lamp("on", WHITE, white(3000)) });
    key("ArrowRight");
    expect(calls.at(-1)).toEqual(["light.a", { color_temp_kelvin: 3100 }]);
    key("ArrowLeft", true);
    expect(calls.at(-1)).toEqual(["light.a", { color_temp_kelvin: 2600 }]);
  });

  test("go around the ring, and from color to white and back", () => {
    const { calls, key } = make({ "light.a": lamp("on", COLOR, color(90, 2)) });
    key("ArrowRight");
    expect(calls.at(-1)).toEqual(["light.a", { hs_color: [92, 2] }]);
    key("ArrowDown");
    key("ArrowDown");
    expect(calls.at(-1)?.[1]).toHaveProperty("color_temp_kelvin");
    key("ArrowUp");
    expect(calls.at(-1)?.[1]).toHaveProperty("hs_color");
  });

  test("move one color of a room, and leave a lamp that is off alone", () => {
    const { calls, key } = make({
      "light.a": lamp("on", COLOR, color(262, 60)),
      "light.b": lamp("on", COLOR, white(2700)),
      "light.c": lamp("off", COLOR),
    });
    key("ArrowRight");
    expect(calls).toEqual([["light.a", { hs_color: [264, 60] }]]);
  });
});

test("the lamp follows the finger, not only at the end", async () => {
  const { wheel, calls, at } = make({
    "light.a": lamp("on", COLOR, color(90, 100)),
  });
  wheel.drag.down(at(97, 50));
  const seen: number[] = [];
  for (const [x, y] of [
    [97, 50],
    [50, 97],
    [3, 50],
  ]) {
    wheel.drag.move(at(x, y));
    // eslint-disable-next-line no-await-in-loop -- a finger that rests now and then
    await Bun.sleep(180);
    seen.push(calls.length);
  }
  expect(seen).toEqual([1, 2, 3]);
  wheel.drag.up(at(3, 50));
});

test("a lamp that is off has a marker while it's dragged", () => {
  const { wheel, at } = make({ "light.a": lamp("off", COLOR) });
  expect(wheel.markers()).toEqual([]);
  wheel.drag.down(at(97, 50));
  expect(wheel.markers()).toHaveLength(1);
  wheel.drag.up(at(97, 50));
});

test("a color lamp without white shows what it made of it", () => {
  const states = { "light.a": lamp("on", ["hs"], color(200, 90)) };
  const { wheel } = make(states);
  wheel.apply(["light.a"], { k: 2700 });
  expect(wheel.shadeOf("light.a")).toEqual({ k: 2700 });
  states["light.a"] = lamp("on", ["hs"], color(29, 65));
  expect(wheel.shadeOf("light.a")).toEqual({ h: 29, s: 65 });
});

test("a late answer to an earlier color doesn't pull the marker back", () => {
  const states = { "light.a": lamp("on", COLOR, white(3000)) };
  const { wheel } = make(states);
  wheel.apply(["light.a"], { h: 90, s: 100 });
  wheel.apply(["light.a"], { k: 4268 });
  states["light.a"] = lamp("on", COLOR, color(90, 100));
  expect(wheel.shadeOf("light.a")).toEqual({ k: 4268 });
});

test("the keys leave a lamp alone that they pass on the way", () => {
  const { calls, key } = make({
    "light.a": lamp("on", COLOR, white(2700)),
    "light.b": lamp("on", COLOR, white(3000)),
  });
  for (let n = 0; n < 6; n += 1) key("ArrowRight");
  expect(new Set(calls.map(([id]) => id))).toEqual(new Set(["light.a"]));
  expect(calls.at(-1)?.[1]).toEqual({ color_temp_kelvin: 3300 });
});

test("a key that is held sends a few times per second", () => {
  const { wheel, calls } = make({ "light.a": lamp("on", WHITE, white(3000)) });
  for (let n = 0; n < 30; n += 1)
    wheel.key({
      key: "ArrowRight",
      repeat: n > 0,
      preventDefault: () => {},
    } as KeyboardEvent);
  expect(calls).toHaveLength(1);
});

test("a lamp that is off starts from warm white, as Home Assistant reports it", () => {
  const off = { color_mode: null, color_temp_kelvin: null, hs_color: null };
  const { calls, key } = make({ "light.a": lamp("off", COLOR, off) });
  key("ArrowRight");
  expect(calls).toEqual([["light.a", { color_temp_kelvin: 2800 }]]);
});

test("a lamp without white: a late answer to an earlier color doesn't count either", () => {
  const states = { "light.a": lamp("on", ["hs"], color(0, 80)) };
  const { wheel } = make(states);
  wheel.apply(["light.a"], { h: 90, s: 80 });
  wheel.apply(["light.a"], { h: 270, s: 80 });
  states["light.a"] = lamp("on", ["hs"], color(90, 80));
  expect(wheel.shadeOf("light.a")).toEqual({ h: 270, s: 80 });
});

test("a lamp that went offline between two keys isn't asked any more", () => {
  const states = {
    "light.a": lamp("on", COLOR, white(3000)),
    "light.b": lamp("on", COLOR, white(3000)),
  };
  const { calls, key } = make(states);
  key("ArrowRight");
  states["light.b"] = lamp("unavailable", COLOR);
  calls.length = 0;
  key("ArrowRight");
  expect(calls.map(([id]) => id)).toEqual(["light.a"]);
});
