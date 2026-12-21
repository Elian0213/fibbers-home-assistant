import { describe, expect, test } from "bun:test";

import {
  ago,
  compact,
  date,
  day,
  euros,
  exactEuros,
  monthLong,
  monthShort,
  signedEuros,
  weekday,
} from "./format";

// Intl puts a (narrow) no-break space between € and the number in Dutch.
const plain = (s: string): string => s.replace(/[\u00a0\u202f]/g, " ");

describe("money", () => {
  test("whole euros on cards, rounded", () => {
    expect(euros("en", 1234.6)).toBe("€1,235");
    expect(plain(euros("nl", 1234.6))).toBe("€ 1.235");
  });

  test("cents in payment lists", () => {
    expect(exactEuros("en", 7.5)).toBe("€7.50");
  });

  test("a sign for money in and out, none for zero", () => {
    expect(signedEuros("en", 42)).toBe("+€42");
    expect(signedEuros("en", -3.21, true)).toBe("\u2212€3.21");
    expect(signedEuros("en", 0.2)).toBe("€0");
  });
});

describe("dates", () => {
  test("a day as weekday, day and month", () => {
    expect(day("en", "2031-07-17")).toBe("Thu 17 Jul");
    expect(day("nl", "2031-07-17")).toBe("do 17 jul");
  });

  test("compact amounts for bars", () => {
    expect(compact("en", 2889)).toBe("2.9k");
    expect(compact("en", -200)).toBe("\u2212200");
    expect(compact("nl", 2889)).toBe("2,9k");
  });

  test("the weekday alone", () => {
    expect(weekday("en", "2031-07-17")).toBe("Thu");
  });

  test("a date without the weekday", () => {
    expect(date("en", "2031-07-17")).toBe("17 Jul");
  });

  test("months for headings and strip columns", () => {
    expect(monthLong("en", "2031-07")).toBe("July 2031");
    expect(monthLong("nl", "2031-07")).toBe("juli 2031");
    expect(monthShort("en", "2031-07")).toBe("Jul");
  });
});

describe("ago", () => {
  const now = Date.parse("2031-03-03T10:00:00Z");
  const en = { language: "en" };

  test("minutes, hours, then days", () => {
    expect(ago(en, "2031-03-03T10:00:00Z", now)).toBe("now");
    expect(ago(en, "2031-03-03T09:22:00Z", now)).toBe("38 minutes ago");
    expect(ago(en, "2031-03-03T07:00:00Z", now)).toBe("3 hours ago");
    expect(ago(en, "2031-03-02T08:00:00Z", now)).toBe("yesterday");
    // In the reader's language.
    expect(ago({ language: "nl" }, "2031-03-03T09:22:00Z", now)).not.toBe(
      "38 minutes ago",
    );
  });
});
