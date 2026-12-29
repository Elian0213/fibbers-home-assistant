import { describe, expect, test } from "bun:test";

import {
  ago,
  columnAmount,
  compact,
  date,
  day,
  euros,
  exactEuros,
  monthLong,
  monthShort,
  shortEuros,
  signedEuros,
  weekday,
  plainEuros,
} from "./format";

// Intl puts a (narrow) no-break space between € and the number in Dutch.
const plain = (s: string): string => s.replace(/[\u00a0\u202f]/g, " ");

describe("money", () => {
  test("whole euros on cards, rounded-box", () => {
    expect(euros("en", 1234.6)).toBe("€1,235");
    expect(plain(euros("nl", 1234.6))).toBe("€ 1.235");
  });

  test("an amount above a bar, without a euro sign", () => {
    const amounts = [1000, -200, -1234, 9999, 12345, 123456];
    const written = (hl: string) => amounts.map((n) => columnAmount(hl, n));
    expect(written("en")).toEqual([
      "1,000",
      "−200",
      "−1.2k",
      "9,999",
      "12k",
      "123k",
    ]);
    expect(written("nl")).toEqual([
      "1.000",
      "−200",
      "−1,2k",
      "9.999",
      "12k",
      "123k",
    ]);
  });

  test("cents in payment lists", () => {
    expect(exactEuros("en", 7.5)).toBe("€7.50");
  });

  test("a sign for money in and out, none for zero", () => {
    expect(signedEuros("en", 42)).toBe("+€42");
    expect(signedEuros("en", -3.21, true)).toBe("\u2212€3.21");
    expect(signedEuros("en", 0.2)).toBe("€0");
  });

  test("an amount rounds the same way in and out", () => {
    expect(euros("en", 422.5)).toBe("€423");
    expect(euros("en", -422.5)).toBe("\u2212€423");
    expect(euros("en", -0.4)).toBe("€0");
  });

  test("a minus but no plus for what is left", () => {
    expect(euros("en", 728.33)).toBe("€728");
    expect(exactEuros("en", -93.1)).toBe("\u2212€93.10");
  });
});

describe("an amount in a sentence", () => {
  test("has cents only when there are any", () => {
    expect([845, 77.5, 0, 422.004].map((n) => plainEuros("en", n))).toEqual([
      "€845",
      "€77.50",
      "€0",
      "€422",
    ]);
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
    expect(monthLong("nl", "2031-07")).toBe("Juli 2031");
    expect(monthShort("en", "2031-07")).toBe("Jul");
  });
});

describe("ago", () => {
  const now = Date.parse("2031-03-03T10:00:00Z");
  const en = { locale: { language: "en" } };

  test("minutes, hours, then days", () => {
    expect(ago(en, "2031-03-03T10:00:00Z", now)).toBe("now");
    expect(ago(en, "2031-03-03T09:22:00Z", now)).toBe("38 minutes ago");
    expect(ago(en, "2031-03-03T07:00:00Z", now)).toBe("3 hours ago");
    expect(ago(en, "2031-03-02T08:00:00Z", now)).toBe("yesterday");
    // In the reader's language.
    expect(
      ago({ locale: { language: "nl" } }, "2031-03-03T09:22:00Z", now),
    ).not.toBe("38 minutes ago");
  });
});

describe("shortEuros", () => {
  test("one decimal, unless it is a round thousand", () => {
    const short = (n: number) => shortEuros("en", n);
    expect([3250, -1200, 1000, 250, 0, -200].map(short)).toEqual([
      "+3.3k",
      "\u22121.2k",
      "+1k",
      "+250",
      "0",
      "\u2212200",
    ]);
    // 1.0k isn't a round thousand, and says so.
    expect([1020, 12500, 999.6].map(short)).toEqual(["+1.0k", "+12.5k", "+1k"]);
    expect(shortEuros("nl", 3250)).toBe("+3,3k");
  });
});
