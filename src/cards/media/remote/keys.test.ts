import { describe, expect, test } from "bun:test";

import { remoteKey } from "./keys";

const press = (key: string, on = "div", more = {}) => {
  const did: string[] = [];
  let stopped = false;
  remoteKey(
    {
      send: (k) => did.push(k),
      playPause: () => did.push("play"),
      volumeStep: (way) => did.push(way > 0 ? "louder" : "quieter"),
      mute: () => did.push("mute"),
    },
    {
      key,
      composedPath: () => [{ matches: (s: string) => s.includes(on) }],
      preventDefault: () => {
        stopped = true;
      },
      stopPropagation: () => {},
      ...more,
    } as unknown as KeyboardEvent,
  );
  return { did, stopped };
};

describe("the keys of the remote", () => {
  test.each([
    ["ArrowUp", "up"],
    ["Enter", "ok"],
    ["Escape", "back"],
    ["Backspace", "back"],
    [" ", "play"],
    ["+", "louder"],
    ["-", "quieter"],
    ["m", "mute"],
  ])("%p is %p", (key, does) => {
    expect(press(key)).toEqual({ did: [does], stopped: true });
  });

  test("on the pad the space bar chooses", () => {
    expect(press(" ", "[role=application]").did).toEqual(["ok"]);
  });

  test("another key goes on to Home Assistant", () => {
    expect(press("e")).toEqual({ did: [], stopped: false });
    expect(press("ArrowUp", "div", { ctrlKey: true }).did).toEqual([]);
    expect(press("ArrowUp", "div", { defaultPrevented: true }).did).toEqual([]);
  });

  test("a button is pressed, and in a field a letter is a letter", () => {
    expect(press("Enter", "button").did).toEqual([]);
    expect(press("m", "input").did).toEqual([]);
    expect(press("ArrowLeft", "[role=slider]").did).toEqual([]);
  });
});
