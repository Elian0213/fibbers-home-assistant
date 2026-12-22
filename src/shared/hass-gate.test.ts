/* Unit tests for hassChanged, the shared shouldUpdate filter. */
import { describe, expect, test } from "bun:test";

import type { PropertyValues } from "lit";

import { hassChanged } from "./hass-gate";

const st = (state: string) => ({ state });
const base = {
  states: { "sensor.a": st("1"), "sensor.b": st("2") },
  locale: { language: "en" },
  language: "en",
  themes: { darkMode: true },
} as never;

const changes = (entries: [string, unknown][]): PropertyValues =>
  new Map(entries) as PropertyValues;

describe("hassChanged", () => {
  test("a hass push that leaves the watched entity alone is skipped", () => {
    const next = {
      ...(base as object),
      states: { ...(base as { states: object }).states, "sensor.b": st("3") },
    } as never;
    expect(hassChanged(changes([["hass", base]]), next, ["sensor.a"])).toBe(
      false,
    );
  });

  test("a new state object of a watched entity renders", () => {
    const next = {
      ...(base as object),
      states: { ...(base as { states: object }).states, "sensor.a": st("1") },
    } as never;
    expect(hassChanged(changes([["hass", base]]), next, ["sensor.a"])).toBe(
      true,
    );
  });

  test("the first hass, other properties, locale and theme render", () => {
    expect(hassChanged(changes([["hass", undefined]]), base, [])).toBe(true);
    expect(hassChanged(changes([["_config", {}]]), base, [])).toBe(true);
    expect(
      hassChanged(
        changes([["hass", base]]),
        { ...(base as object), locale: { language: "nl" } } as never,
        [],
      ),
    ).toBe(true);
    expect(
      hassChanged(
        changes([["hass", base]]),
        { ...(base as object), themes: { darkMode: false } } as never,
        [],
      ),
    ).toBe(true);
  });

  test("unset ids are ignored", () => {
    expect(hassChanged(changes([["hass", base]]), base, [undefined])).toBe(
      false,
    );
  });
});
