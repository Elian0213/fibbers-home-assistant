// Every card in the picker can be set up from the Home Assistant screen: a stub config for the
// live preview and a visual editor. Read from the source, so it runs without a DOM.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "bun:test";

const root = (file: string): string =>
  readFileSync(join(import.meta.dir, "..", file), "utf8");

test("the docs name the Home Assistant version HACS asks for", () => {
  const { homeassistant } = JSON.parse(root("hacs.json"));
  expect(homeassistant).toBe("2026.10.0");
  const version = homeassistant.replace(/\.0$/, "");
  expect(root("README.md")).toContain(`Home Assistant ${version} or newer`);
  expect(root("storybook/stories/Installation.mdx")).toContain(
    `Home Assistant **${version}** or newer`,
  );
});

const read = (path: string): string => {
  const file = join(import.meta.dir, `${path}.ts`);
  return readFileSync(
    existsSync(file) ? file : join(import.meta.dir, path, "index.ts"),
    "utf8",
  );
};

const loaded = [...read("index").matchAll(/^import "\.\/(cards\/[^"]+)";/gm)]
  .map(([, path]) => read(path))
  .filter((src) => src.includes("@registerCard("));
const registered = loaded.map((src) => {
  const [, options = ""] =
    src.match(/@registerCard\(([\s\S]*?)\)\s*export (?:default )?class/) ?? [];
  const [, tag, name, description] =
    options.match(/^\s*"(fibbers-[a-z-]+)",\s*"([^"]+)",\s*"([^"]+)"/) ?? [];
  return {
    tag,
    name,
    description,
    src,
    docs: options.match(/\bdocs: "([^"]+)"/)?.[1],
    preview: !options.includes("preview: false"),
    suggests: options.includes("suggest:"),
  };
});
const short = (tag?: string) => tag?.replace("fibbers-", "");

// The ids of the docs pages, from the story titles as Storybook makes them.
const stories = join(import.meta.dir, "../storybook/stories");
const docsPages = readdirSync(stories, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".stories.js"))
  .map((file) => readFileSync(join(stories, file), "utf8"))
  .filter((src) => src.includes('"autodocs"'))
  .map((src) => src.match(/^ {2}title: "([^"]+)",$/m)?.[1] ?? "")
  .map((title) =>
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
  );

// The Past cards inherit their editor from this base.
const pastCard = read("cards/finance/lib/past-card");

describe("card registry", () => {
  test("the picker shows every card, in this order", () => {
    expect(registered.map(({ tag }) => short(tag))).toEqual([
      "nav",
      "title",
      "buttons",
      "list",
      "value",
      "back",
      "sheet",
      "collapse",
      "section",
      "room",
      "light-group",
      "light-row",
      "light-detail",
      "alert",
      "chips",
      "scene",
      "stat",
      "graph",
      "entities",
      "rows",
      "presence",
      "backup",
      "weather",
      "media",
      "sysmon",
      "scheduler",
      "remote",
      "climate",
      "number",
      "select",
      "toggle",
      "master",
      "datetime",
      "alarm",
      "greeting",
      "accounts",
      "today",
      "finance-title",
      "week",
      "insights",
      "goal",
      "money-flow",
      "savings-circle",
      "move-next",
      "day-pace",
      "plan-links",
      "period",
      "savings-growth",
      "category-trend",
      "questions",
      "money-flow-list",
      "bank-status",
    ]);
    expect(registered.filter((c) => !c.name || !c.description)).toEqual([]);
  });

  test("the help link of every card opens its own docs page", () => {
    expect(
      registered.filter(({ docs }) => !docs || !docsPages.includes(docs)),
    ).toEqual([]);
  });

  test("these cards are offered for an entity", () => {
    expect(
      registered.filter((c) => c.suggests).map(({ tag }) => short(tag)),
    ).toEqual([
      "buttons",
      "list",
      "value",
      "room",
      "light-group",
      "light-row",
      "stat",
      "graph",
      "presence",
      "weather",
      "media",
      "climate",
      "number",
      "select",
      "toggle",
      "datetime",
    ]);
  });

  test("a card that needs Fibbers Bridge has no live preview, every other card has", () => {
    registered.forEach(({ tag, docs, preview }) => {
      const needsBridge =
        docs?.startsWith("cards-finance-") && tag !== "fibbers-finance-title";
      expect(`${tag} ${preview}`).toBe(`${tag} ${!needsBridge}`);
    });
  });

  registered.forEach(({ tag, src: own }) => {
    test(`${tag} has a stub config and a GUI editor`, () => {
      const src = /extends (Past|Period)Card/.test(own) ? own + pastCard : own;
      expect(src).toContain("static getStubConfig(");
      expect(src).toContain("static getConfigElement(");
    });
  });
});
