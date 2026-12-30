import { describe, expect, test } from "bun:test";

import { persistKey, remoteProblem } from "./config";

const TV = { entity: "remote.tv", media_player: "media_player.tv" };
const problem = (config: object): string | undefined =>
  remoteProblem({ type: "custom:fibbers-remote", ...config });

describe("a remote that works says nothing", () => {
  test.each([
    [{ entity: "remote.tv" }],
    [{ devices: [TV, { entity: "remote.box" }] }],
    [{ ...TV, devices: [] }],
    [{ ...TV, device: "generic", commands: { up: "KEY_UP" } }],
    [{ ...TV, dpad: "buttons", volume_entity: "media_player.amp" }],
    [{ ...TV, sources: "auto", favourites: ["Films"] }],
    [{ ...TV, power_on: "media_player.box", power_off: { action: "toggle" } }],
    [{ ...TV, touchpad: { sensitivity: 2 }, shortcuts: [{ name: "A" }] }],
  ])("%j", (config) => {
    expect(problem(config)).toBeUndefined();
  });
});

describe("and one that can't work says why", () => {
  test.each([
    [{ media_player: "media_player.speaker" }, "fibbers-player"],
    [{ devices: [TV, { name: "Box" }] }, "devices[1]: entity"],
    [{ entity: "media_player.tv" }, "entity (a remote)"],
    [{ ...TV, device: "roku" }, "device must be"],
    [{ ...TV, device: "generic" }, "commands"],
    [{ ...TV, dpad: "wheel" }, "dpad"],
    [{ ...TV, sources: "all" }, "sources"],
    [{ entity: "remote.tv", sources: "auto" }, "media_player"],
    [{ ...TV, volume_entity: "light.amp" }, "volume_entity"],
    [{ ...TV, touchpad: "large" }, "touchpad"],
    [{ ...TV, touchpad: { sensitivity: 9 } }, "sensitivity"],
    [{ ...TV, power_on: "tv" }, "power_on"],
    [{ ...TV, power_off: { service: "a.b" } }, "power_off"],
    [{ ...TV, shortcuts: "film" }, "shortcuts"],
  ])("%j", (config, words) => {
    expect(problem(config)).toContain(words);
  });
});

test("the chosen device is kept per list of devices", () => {
  expect(persistKey([TV, { entity: "remote.box" }])).toBe(
    "fibbers:remote:remote.tv|remote.box",
  );
});
