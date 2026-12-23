import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";

import {
  categoryName,
  formatParams,
  hasMessage,
  messages,
  messageText,
  midSentence,
  readable,
} from "./labels";

let warn: ReturnType<typeof spyOn>;
beforeEach(() => {
  warn = spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("readable fallback", () => {
  test("a key becomes words", () => {
    expect(readable("eating_out")).toBe("Eating out");
    expect(readable("chemist-pharmacy")).toBe("Chemist pharmacy");
  });
});

describe("messages", () => {
  test("money and days are written out, days drive the plural", () => {
    const p = formatParams("en", { per_day: 21, date: "2031-07-17", days: 1 });
    expect(p.per_day).toBe("€21");
    expect(p.date).toBe("17 Jul");
    expect(p.count).toBe(1);
  });

  test("a known key is worded in the reader's language", () => {
    const m = {
      key: "until_income",
      params: { per_day: 30, days: 4, person: "Sam", date: "2031-07-17" },
    };
    expect(messageText("en", "explanation", m)).toBe(
      "€30 a day for 4 days, until Sam's income on 17 Jul.",
    );
    expect(messageText("nl", "explanation", m)).toContain("Sam");
  });

  test("a negative amount went over: its own sentence, no sign", () => {
    const m = (amount: number) => ({
      key: "carried_over",
      params: { amount, per_day: 77, days: 3, date: "2031-12-24" },
    });
    expect(messageText("en", "explanation", m(-32))).toBe(
      "Yesterday went €32 over, so the coming 3 days share that: €77 a day until 24 Dec.",
    );
    expect(messageText("en", "explanation", m(32))).toContain(
      "€32 was left over",
    );
  });

  test("an unknown key shows as words and warns once", () => {
    const m = { key: "brand_new_reason" };
    expect(messageText("en", "explanation", m)).toBe("Brand new reason");
    messageText("en", "explanation", m);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("tells a known key from one this version has no words for", () => {
    const has = (key: string) => hasMessage("en", "advice", { key }, "title");
    expect(has("save_this_period")).toBe(true);
    expect(has("brand_new_advice")).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  test("saving this period reads apart from saving on payday", () => {
    const m = {
      key: "save_this_period",
      params: { amount: 150, date: "2031-12-24" },
    };
    expect(messageText("en", "advice", m, "title")).toBe(
      "Move €150 to savings this period",
    );
    expect(messageText("nl", "advice", m, "line")).toContain("24 dec");
  });

  test("every allowance the bridge names has words", () => {
    ["zorgtoeslag", "kindgebonden_budget", "voorlopige_teruggaaf"].forEach(
      (key) => messageText("en", "allowance", { key }),
    );
    expect(warn).not.toHaveBeenCalled();
  });

  test("only {key} objects are kept", () => {
    expect(messages([{ key: "a" }, null, { nokey: 1 }, "x"])).toEqual([
      { key: "a" },
    ]);
    expect(messages(undefined)).toEqual([]);
  });
});

describe("midSentence", () => {
  test("lowers a label's capital, but leaves an abbreviation", () => {
    expect(midSentence("Eating out")).toBe("eating out");
    expect(midSentence("TV")).toBe("TV");
    expect(midSentence("")).toBe("");
  });
});

test("a category named like everything fixed becomes the other bills", () => {
  expect(categoryName("en", "Fixed costs")).toBe("Other bills");
  expect(categoryName("nl", "Vaste lasten")).toBe("Overige rekeningen");
  expect(categoryName("en", "Groceries")).toBe("Groceries");
});

test("and so does one the bridge calls bills, in either language", () => {
  expect(categoryName("en", "Bills")).toBe("Other bills");
  expect(categoryName("nl", "Bills")).toBe("Overige rekeningen");
  expect(categoryName("nl", "Rekeningen")).toBe("Overige rekeningen");
});
