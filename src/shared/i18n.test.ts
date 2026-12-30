/* Unit tests for the i18n layer. Note: en.json and nl.json currently have full
 * key parity, so the "key present in en but missing in nl" fallback line is
 * unreachable with real keys — the catalog-level fallback (unknown language →
 * en) is covered instead. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "bun:test";

import en from "../translations/en.json";
import nl from "../translations/nl.json";

import { langOf, t } from "./i18n";

describe("langOf", () => {
  test("null/undefined resolve to en", () => {
    expect(langOf(null)).toBe("en");
    expect(langOf(undefined)).toBe("en");
  });

  test("a bare language string passes through untouched", () => {
    expect(langOf("de-CH")).toBe("de-CH");
    expect(langOf("nl")).toBe("nl");
  });

  test("a hass object resolves locale.language", () => {
    expect(langOf({ locale: { language: "nl" } })).toBe("nl");
  });

  test("an object with neither field resolves to en", () => {
    expect(langOf({})).toBe("en");
  });
});

describe("t — catalog resolution", () => {
  test("en is the default", () => {
    expect(t(undefined, "common.not_available")).toBe("Not available");
  });

  test("nl resolves the Dutch catalog", () => {
    expect(t("nl", "common.not_available")).toBe("Niet beschikbaar");
    expect(t({ locale: { language: "nl" } }, "light_row.on")).toBe("Aan");
  });

  test("a regional tag falls back to its base language catalog", () => {
    expect(t("nl-NL", "light_row.on")).toBe("Aan");
  });

  test("a language with no catalog falls back to English", () => {
    expect(t("de-CH", "light_row.on")).toBe("On");
    expect(t("fr", "common.not_available")).toBe("Not available");
  });

  test("a totally unknown key returns the key itself", () => {
    expect(t("en", "nope.missing")).toBe("nope.missing");
    expect(t("nl", "nope.missing")).toBe("nope.missing");
  });

  test("a key that dead-ends inside a string returns the key", () => {
    expect(t("en", "common.not_available.deeper")).toBe(
      "common.not_available.deeper",
    );
  });
});

describe("t — interpolation", () => {
  test("replaces {vars}", () => {
    expect(t("en", "room.lamps_on", { on: 3, total: 7 })).toBe(
      "3 of 7 lamps on",
    );
    expect(t("nl", "room.state_count", { on: 2, total: 5 })).toBe(
      "2 van 5 aan",
    );
  });

  test("a missing var stays verbatim in the string", () => {
    expect(t("en", "room.lamps_on", { on: 3 })).toBe("3 of {total} lamps on");
  });

  test("no vars at all leaves placeholders untouched", () => {
    expect(t("en", "common.show_all")).toBe("All {n}");
  });
});

describe("t — pluralisation", () => {
  test("count === 1 picks the <key>_one sibling", () => {
    expect(t("en", "alert.updates_available", { count: 1 })).toBe(
      "1 update available",
    );
    expect(t("nl", "buttons.lamps", { count: 1 })).toBe("1 lamp");
  });

  test("count !== 1 uses the base key", () => {
    expect(t("en", "alert.updates_available", { n: 4, count: 4 })).toBe(
      "4 updates available",
    );
    expect(t("nl", "buttons.lamps", { count: 2 })).toBe("2 lampen");
    expect(t("en", "alert.updates_available", { n: 0, count: 0 })).toBe(
      "0 updates available",
    );
  });

  test("a string count coerces — '1' still picks the _one form", () => {
    expect(t("en", "alert.updates_available", { count: "1" })).toBe(
      "1 update available",
    );
  });

  test("a key without a _one sibling just uses the base key", () => {
    expect(t("en", "common.minutes_ago", { n: 1, count: 1 })).toBe("1 min ago");
  });
});

describe("counted texts", () => {
  interface Catalog {
    [key: string]: string | Catalog;
  }
  const texts = (cat: Catalog, path = ""): [string, string][] =>
    Object.entries(cat).flatMap(([k, v]) =>
      typeof v === "string"
        ? [[`${path}${k}`, v] as [string, string]]
        : texts(v, `${path}${k}.`),
    );

  test.each([
    ["en", en],
    ["nl", nl],
  ])("%s has a singular for every one", (_, catalog) => {
    const all = new Map(texts(catalog));
    const missing = [...all].filter(
      ([key, text]) =>
        /\{(count|days)\}/.test(text) &&
        !key.endsWith("_one") &&
        !all.has(`${key}_one`),
    );
    expect(missing.map(([key]) => key)).toEqual([]);
  });

  test("one of something is singular", () => {
    const why = { amount: "€5", count: 1 };
    expect(t("en", "money.questions.why", why)).toContain("1 payment");
    expect(t("nl", "money.questions.why", why)).toContain("1 betaling");
    expect(t("nl", "common.days_ago", { count: 1 })).toBe("1 dag geleden");
  });
});

test("every text the cards ask for exists", () => {
  const root = join(import.meta.dir, "..");
  const asked = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.ts$/.test(file) && !/\.test\.ts$|generated/.test(file))
    .flatMap((file) => [
      ...readFileSync(join(root, file), "utf8").matchAll(
        /\bt\(\s*[\w.]+,\s*"([a-z][\w.]+)"/g,
      ),
    ])
    .map(([, key]) => key);
  expect(asked.length).toBeGreaterThan(200);
  expect(asked.filter((key) => t("en", key) === key)).toEqual([]);
});
