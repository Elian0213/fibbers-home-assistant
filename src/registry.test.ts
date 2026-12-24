/* Every card in the picker must be configurable from the HA GUI: a stub config
 * for the live preview and a visual editor. Checked statically, from the
 * registry's imports, so it runs without a DOM. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "bun:test";

const SRC = join(import.meta.dir);
const index = readFileSync(join(SRC, "index.ts"), "utf8");

// `[ "fibbers-x", FibbersX, ...` entries of the CARDS table.
const registered = [
  ...index.matchAll(/\[\s*"(fibbers-[a-z-]+)",\s*(Fibbers\w+),/g),
].map(([, tag, cls]) => ({ tag, cls }));

const fileOf = (cls: string): string => {
  const m = index.match(
    new RegExp(`import [{] ${cls} [}] from "[.]/([^"]+)";`),
  );
  if (!m) throw new Error(`no import for ${cls}`);
  const base = join(SRC, m[1]);
  try {
    return readFileSync(`${base}.ts`, "utf8");
  } catch (_) {
    return readFileSync(join(base, "index.ts"), "utf8");
  }
};

// The Past cards inherit their editor from this base.
const pastCard = readFileSync(
  join(SRC, "cards/money/finance/past-card.ts"),
  "utf8",
);

describe("card registry", () => {
  test("lists every card", () => {
    expect(registered.length).toBeGreaterThan(30);
  });

  registered.forEach(({ tag, cls }) => {
    test(`${tag} has a stub config and a GUI editor`, () => {
      const own = fileOf(cls);
      const src = /extends (Past|Period)Card/.test(own) ? own + pastCard : own;
      expect(src).toContain("static getStubConfig(");
      expect(src).toContain("static getConfigElement(");
    });
  });
});
