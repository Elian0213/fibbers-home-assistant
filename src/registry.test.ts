// Every card in the picker can be set up from the Home Assistant screen: a stub config for the
// live preview and a visual editor. Read from the source, so it runs without a DOM.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "bun:test";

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
  const [, tag, name, description] =
    src.match(
      /@registerCard\(\s*"(fibbers-[a-z-]+)",\s*"([^"]+)",\s*"([^"]+)",?\s*\)/,
    ) ?? [];
  return { tag, name, description, src };
});

// The Past cards inherit their editor from this base.
const pastCard = read("cards/money/finance/past-card");

describe("card registry", () => {
  test("the picker shows every card, in this order", () => {
    expect(registered.map(({ tag }) => tag?.replace("fibbers-", ""))).toEqual([
      "nav",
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
      "agreements",
      "expense",
      "accounts",
      "today",
      "finance-title",
      "week",
      "insights",
      "goal",
      "money-flow",
      "next-steps",
      "savings-circle",
      "move-next",
      "day-pace",
      "plan-links",
      "bills",
      "income",
      "transfer-plan",
      "what-if",
      "period-math",
      "month-strip",
      "month-summary",
      "standouts",
      "period",
      "savings-growth",
      "category-trend",
      "category-list",
      "questions",
      "money-flow-list",
      "transactions",
      "bank-status",
    ]);
    expect(registered.filter((c) => !c.name || !c.description)).toEqual([]);
  });

  registered.forEach(({ tag, src: own }) => {
    test(`${tag} has a stub config and a GUI editor`, () => {
      const src = /extends (Past|Period)Card/.test(own) ? own + pastCard : own;
      expect(src).toContain("static getStubConfig(");
      expect(src).toContain("static getConfigElement(");
    });
  });
});
