import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import { greeting, whoIsHome } from "./title-texts";

const person = (name: string, state: string) => ({
  entity_id: `person.${name.toLowerCase()}`,
  state,
  attributes: { friendly_name: name },
});
const home = (...people: ReturnType<typeof person>[]) =>
  ({
    locale: { language: "en" },
    states: Object.fromEntries(people.map((p) => [p.entity_id, p])),
  }) as unknown as HomeAssistant;
const ids = ["person.kim", "person.robin", "person.sam"];

describe("greeting", () => {
  test.each([
    [0, "Good night"],
    [5, "Good night"],
    [6, "Good morning"],
    [12, "Good afternoon"],
    [18, "Good evening"],
    [23, "Good night"],
  ])("at %i o'clock", (hour, words) => {
    expect(greeting(home(), undefined, new Date(2031, 2, 3, hour))).toBe(words);
  });

  test("has the name of a person, when there is one", () => {
    const at = new Date(2031, 2, 3, 20);
    const hass = home(person("Robin", "home"));
    expect(greeting(hass, "person.robin", at)).toBe("Good evening, Robin");
    expect(greeting(hass, "person.robim", at)).toBe("Good evening");
  });
});

describe("whoIsHome", () => {
  test("nobody, one, two and three", () => {
    const [kim, robin, sam] = ["Kim", "Robin", "Sam"].map((n) =>
      person(n, "home"),
    );
    expect(whoIsHome(home(person("Robin", "not_home")), ids)).toBe(
      "Nobody home",
    );
    expect(whoIsHome(home(robin), ids)).toBe("Robin is home");
    expect(whoIsHome(home(robin, sam), ids)).toBe("Robin and Sam are home");
    expect(whoIsHome(home(kim, robin, sam), ids)).toBe(
      "Kim, Robin and Sam are home",
    );
  });
});
