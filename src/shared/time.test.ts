import { describe, expect, test } from "bun:test";

import {
  agoText,
  clockParts,
  clockTime,
  fmtTime,
  livePosition,
  timeOfDay,
  whenText,
} from "./time";

describe("livePosition", () => {
  test("adds elapsed wall time while playing", () => {
    const p = livePosition(300, 1000, true, 6000, 5400);
    expect(p).toEqual({ pos: 305, dur: 5400 });
  });
  test("paused holds the reported position", () => {
    expect(livePosition(300, 1000, false, 6000, 5400)?.pos).toBe(300);
  });
  test("clamps to duration", () => {
    expect(livePosition(5399, 0, true, 10000, 5400)?.pos).toBe(5400);
  });
  test("null when position/duration are unusable", () => {
    expect(livePosition(NaN, 0, true, 0, 100)).toBeNull();
    expect(livePosition(10, 0, true, 0, 0)).toBeNull();
  });
});

describe("fmtTime", () => {
  test("m:ss under an hour, h:mm:ss past it, floored at 0", () => {
    expect(fmtTime(0)).toBe("0:00");
    expect(fmtTime(65)).toBe("1:05");
    expect(fmtTime(3661)).toBe("1:01:01");
    expect(fmtTime(-5)).toBe("0:00");
  });
});

describe("timeOfDay", () => {
  const at = (hour: number, minute = 0): Date =>
    new Date(2031, 2, 3, hour, minute);
  const profile = (time_format: string, language = "en") => ({
    locale: { language, time_format },
  });

  test("a 12-hour clock has no leading zero, at midnight and noon too", () => {
    const hl = profile("12");
    expect(timeOfDay(hl, at(0))).toBe("12:00 AM");
    expect(timeOfDay(hl, at(2))).toBe("2:00 AM");
    expect(timeOfDay(hl, at(12))).toBe("12:00 PM");
    expect(timeOfDay(hl, at(14, 5))).toBe("2:05 PM");
  });

  test("a 24-hour clock has two digits, and midnight is 00:00", () => {
    const hl = profile("24");
    expect(timeOfDay(hl, at(0))).toBe("00:00");
    expect(timeOfDay(hl, at(2))).toBe("02:00");
    expect(timeOfDay(hl, at(12))).toBe("12:00");
    expect(timeOfDay(hl, at(14, 5))).toBe("14:05");
  });

  test("the profile wins from the language", () => {
    expect(timeOfDay(profile("24", "en"), at(14))).toBe("14:00");
    expect(timeOfDay(profile("12", "nl"), at(14))).toMatch(/^2:00 p/);
  });

  test("without a choice the language decides", () => {
    expect(timeOfDay(profile("language", "en"), at(2))).toBe("2:00 AM");
    expect(timeOfDay(profile("language", "nl"), at(2))).toBe("02:00");
    expect(timeOfDay("nl", at(0))).toBe("00:00");
  });

  test("short: a whole hour on a 12-hour clock is 10 PM, for a narrow column", () => {
    const short = { short: true };
    expect(timeOfDay(profile("12"), at(22), short)).toBe("10 PM");
    expect(timeOfDay(profile("12"), at(0), short)).toBe("12 AM");
    expect(timeOfDay(profile("12"), at(12), short)).toBe("12 PM");
    expect(timeOfDay(profile("12"), at(22, 30), short)).toBe("10:30 PM");
    expect(timeOfDay(profile("24"), at(22), short)).toBe("22:00");
    expect(timeOfDay(profile("24"), at(0), short)).toBe("00:00");
  });

  test("reads a number and a text, and gives nothing for a bad date", () => {
    const hl = profile("24");
    expect(timeOfDay(hl, at(7, 30).getTime())).toBe("07:30");
    expect(timeOfDay(hl, at(7, 30).toISOString())).toBe("07:30");
    expect(timeOfDay(hl, "unknown")).toBe("");
  });

  test("only plain spaces, so a text can be matched and wraps as usual", () => {
    expect(timeOfDay(profile("12"), at(2))).not.toMatch(/[\u202f\u00a0]/);
  });
});

describe("the time of a helper", () => {
  const profile = (time_format: string, language = "en") => ({
    locale: { language, time_format },
  });

  test("follows the clock of the profile", () => {
    expect(clockTime(profile("24"), "07:30:00")).toBe("07:30");
    expect(clockTime(profile("12"), "07:30:00")).toBe("7:30 AM");
    expect(clockTime(profile("12"), "00:05:00")).toBe("12:05 AM");
    expect(clockTime(profile("12"), "12:00:00")).toBe("12:00 PM");
  });

  test("no time gives nothing", () => {
    expect(clockTime(profile("12"), "unavailable")).toBe("");
    expect(clockTime(profile("12"), "2031-03-03")).toBe("");
    expect(clockTime(profile("12"), undefined)).toBe("");
    expect(clockParts(profile("12"), "")).toBeNull();
  });

  test("in parts, for the arrows", () => {
    expect(clockParts(profile("24"), "19:05")).toEqual({
      hour: "19",
      minute: "05",
      half: "",
    });
    expect(clockParts(profile("12"), "19:05")).toEqual({
      hour: "7",
      minute: "05",
      half: "PM",
    });
    expect(clockParts(profile("12", "nl"), "07:05")?.half).toBe("a.m.");
  });
});

describe("agoText", () => {
  const now = Date.UTC(2031, 2, 3, 12);

  test("under a minute it is just now", () => {
    expect(agoText(now, "en", now)).toBe("just now");
    expect(agoText(now - 59_000, "en", now)).toBe("just now");
    expect(agoText(now - 59_000, "nl", now)).toBe("zojuist");
    expect(agoText(now + 5_000, "en", now)).toBe("just now");
  });

  test("from a minute on it counts", () => {
    expect(agoText(now - 60_000, "en", now)).toBe("1 min ago");
    expect(agoText(now - 4 * 60_000, "nl", now)).toBe("4 min geleden");
    expect(agoText(now - 3 * 3_600_000, "en", now)).toBe("3 hr ago");
  });
});

test("a moment to come says how long it takes", () => {
  const now = Date.UTC(2031, 2, 3, 12);
  const en = { locale: { language: "en" } } as never;
  expect(whenText(now + 8 * 3.6e6, en, now)).toBe("in 8 hr");
  expect(whenText(now + 3 * 864e5, en, now)).toBe("in 3 days");
  expect(whenText(now + 5 * 6e4, en, now)).toBe("in 5 min");
  expect(whenText(now + 20e3, en, now)).toBe("just now");
  expect(whenText(now - 5 * 3.6e6, en, now)).toBe("5 hr ago");
  // A clock that is behind: something that just happened isn't in the future.
  expect(agoText(now + 2 * 6e4, en, now)).toBe("just now");
});
