import { beforeEach, describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import {
  forDomains,
  isNumericSensor,
  pickWhere,
  registerCard,
} from "./register";

const state = (
  entity_id: string,
  value: string,
  attributes: Record<string, unknown> = {},
) => ({ entity_id, state: value, attributes });

const hass = {
  states: Object.fromEntries(
    [
      state("sensor.attic", "19.5", { device_class: "temperature" }),
      state("sensor.hall", "54", { device_class: "humidity" }),
      state("sensor.power", "120"),
      state("sensor.washer", "idle"),
      state("sensor.empty", ""),
      state("light.attic", "on"),
    ].map((st) => [st.entity_id, st]),
  ),
} as unknown as HomeAssistant;

const defined = new Map<string, CustomElementConstructor>();
const card = class {} as unknown as CustomElementConstructor;
const entry = (tag: string) =>
  window.customCards!.find((one) => one.type === tag)!;

beforeEach(() => {
  defined.clear();
  Object.assign(globalThis, {
    window: {},
    customElements: {
      get: (tag: string) => defined.get(tag),
      define: (tag: string, cls: CustomElementConstructor) =>
        defined.set(tag, cls),
    },
  });
});

describe("registerCard", () => {
  test("defines the element and adds it to the picker once", () => {
    registerCard("fibbers-one", "One", "The first.")(card);
    registerCard("fibbers-one", "One", "The first.")(card);
    expect(defined.get("fibbers-one")).toBe(card);
    expect(window.customCards).toEqual([
      {
        type: "fibbers-one",
        name: "One",
        description: "The first.",
        preview: true,
        documentationURL: "https://elian0213.github.io/fibbers-home-assistant/",
      },
    ]);
  });

  test("the help link opens the page of the card", () => {
    registerCard("fibbers-one", "One", "The first.", {
      docs: "cards-status-data-one",
    })(card);
    expect(entry("fibbers-one").documentationURL).toBe(
      "https://elian0213.github.io/fibbers-home-assistant/?path=/docs/cards-status-data-one--docs",
    );
  });

  test("a card can leave the live preview out", () => {
    registerCard("fibbers-one", "One", "The first.", { preview: false })(card);
    expect(entry("fibbers-one").preview).toBe(false);
  });

  test("a card without a suggestion has no getEntitySuggestion", () => {
    registerCard("fibbers-one", "One", "The first.")(card);
    expect("getEntitySuggestion" in entry("fibbers-one")).toBe(false);
  });

  test("a suggestion is the config with the type of the card", () => {
    registerCard("fibbers-one", "One", "The first.", {
      suggest: forDomains("light", "switch"),
    })(card);
    const suggest = entry("fibbers-one").getEntitySuggestion!;
    expect(suggest(hass, "light.attic")).toEqual({
      config: { type: "custom:fibbers-one", entity: "light.attic" },
    });
    expect(suggest(hass, "sensor.attic")).toBeNull();
  });

  test("variants keep their labels", () => {
    registerCard("fibbers-one", "One", "The first.", {
      suggest: (_hass, id) => [
        { label: "Card", config: { entity: id } },
        { label: "Tile", config: { entity: id, variant: "tile" } },
      ],
    })(card);
    expect(
      entry("fibbers-one").getEntitySuggestion!(hass, "sensor.attic"),
    ).toEqual([
      {
        label: "Card",
        config: { type: "custom:fibbers-one", entity: "sensor.attic" },
      },
      {
        label: "Tile",
        config: {
          type: "custom:fibbers-one",
          entity: "sensor.attic",
          variant: "tile",
        },
      },
    ]);
  });
});

describe("isNumericSensor", () => {
  const numeric = (id: string, ...classes: string[]) =>
    isNumericSensor(hass.states[id], ...classes);

  test("a sensor that reads a number", () => {
    expect(numeric("sensor.power")).toBe(true);
    expect(numeric("sensor.washer")).toBe(false);
    expect(numeric("sensor.empty")).toBe(false);
    expect(numeric("light.attic")).toBe(false);
    expect(numeric("sensor.gone")).toBe(false);
  });

  test("of a device class when one is asked", () => {
    expect(numeric("sensor.attic", "temperature", "humidity")).toBe(true);
    expect(numeric("sensor.hall", "temperature", "humidity")).toBe(true);
    expect(numeric("sensor.power", "temperature", "humidity")).toBe(false);
  });
});

describe("pickWhere", () => {
  test("entities not on a dashboard yet come first", () => {
    expect(
      pickWhere(
        hass,
        ["sensor.washer", "sensor.power"],
        ["sensor.hall"],
        (st) => isNumericSensor(st),
      ),
    ).toBe("sensor.power");
    expect(
      pickWhere(hass, ["sensor.washer"], ["sensor.hall"], (st) =>
        isNumericSensor(st),
      ),
    ).toBe("sensor.hall");
  });

  test("nothing when the home has none, or the id has no state", () => {
    expect(pickWhere(hass, [], [], () => true)).toBeUndefined();
    expect(pickWhere(hass, ["sensor.gone"], [], () => true)).toBeUndefined();
  });
});
