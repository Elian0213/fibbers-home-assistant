import { describe, expect, test } from "bun:test";

import {
  addDays,
  bridgeToday,
  dayHeading,
  dayLabel,
  daysBetween,
  maskAccount,
  monthStart,
} from "./bank-format";

const nl = { language: "nl" };

describe("bank-format", () => {
  test("day arithmetic across month, year and DST", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-29", -1)).toBe("2026-03-28");
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(monthStart("2026-12-20", -11)).toBe("2026-01-01");
    expect(monthStart("2026-12-20", 1)).toBe("2027-01-01");
  });

  test("day headers: today, yesterday, else the date", () => {
    expect(dayLabel(nl, "2026-12-20")).toBe("zo 20 dec");
    expect(dayHeading(nl, "2026-12-20", "2026-12-20")).toBe(
      "Vandaag · zo 20 dec",
    );
    expect(dayHeading(nl, "2026-12-19", "2026-12-20")).toBe(
      "Gisteren · za 19 dec",
    );
    expect(dayHeading(nl, "2026-12-17", "2026-12-20")).toBe("do 17 dec");
  });

  test("account keys show their last four digits", () => {
    expect(maskAccount("checking_1234")).toBe("···1234");
    expect(maskAccount("cash")).toBe("cash");
  });

  test("the bridge's today: period start plus day - 1, across a month end", () => {
    expect(bridgeToday({ start: "2026-11-25", day: 1 })).toBe("2026-11-25");
    expect(bridgeToday({ start: "2026-11-25", day: 8 })).toBe("2026-12-02");
  });
});
