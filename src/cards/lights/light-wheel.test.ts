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
  return { wheel, calls, drag, key };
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
});
