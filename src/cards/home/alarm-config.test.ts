import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import { alarmTexts, alarmWarning, type AlarmConfig } from "./alarm-config";

const CONFIG: AlarmConfig = {
  type: "custom:fibbers-list",
  enable: "input_boolean.alarm",
  time: "input_datetime.alarm_time",
};

const hass = (
  states: Record<string, string>,
  time_format = "24",
): HomeAssistant =>
  ({
    locale: { language: "en", time_format },
    states: Object.fromEntries(
      Object.entries(states).map(([id, state]) => [id, { state }]),
    ),
  }) as unknown as HomeAssistant;

// A Monday evening.
const NOW = new Date(2031, 2, 3, 19, 0);

describe("alarmTexts", () => {
  test("off, without a helper for the days: every day", () => {
    const texts = alarmTexts(
      hass({
        "input_boolean.alarm": "off",
        "input_datetime.alarm_time": "07:30:00",
      }),
      CONFIG,
      NOW,
    );
    expect(texts).toEqual({
      on: false,
      time: "07:30",
      second: "Off, every day",
      line: "Off. The next one would be tomorrow, 07:30",
      days: "every day",
    });
  });

  test("on: the next time", () => {
    const texts = alarmTexts(
      hass({
        "input_boolean.alarm": "on",
        "input_datetime.alarm_time": "07:30:00",
      }),
      CONFIG,
      NOW,
    );
    expect(texts.second).toBe("Tomorrow, 07:30");
    expect(texts.line).toBe("On. The next one is tomorrow, 07:30");
  });

  test("a 12-hour clock in the profile", () => {
    const at = (enabled: string) =>
      alarmTexts(
        hass(
          {
            "input_boolean.alarm": enabled,
            "input_datetime.alarm_time": "19:30:00",
          },
          "12",
        ),
        CONFIG,
        NOW,
      );
    expect(at("on").time).toBe("7:30 PM");
    expect(at("on").second).toBe("Today, 7:30 PM");
    expect(at("off").line).toBe("Off. The next one would be today, 7:30 PM");
  });

  test("the days of the helper, in small letters", () => {
    const texts = alarmTexts(
      hass({
        "input_boolean.alarm": "off",
        "input_datetime.alarm_time": "21:00:00",
        "input_select.alarm_days": "Workdays",
      }),
      { ...CONFIG, days: "input_select.alarm_days" },
      NOW,
    );
    expect(texts.second).toBe("Off, workdays");
    expect(texts.line).toBe("Off. The next one would be today, 21:00");
  });

  test("days it doesn't know: no next time", () => {
    const texts = alarmTexts(
      hass({
        "input_boolean.alarm": "on",
        "input_datetime.alarm_time": "07:30:00",
        "input_select.alarm_days": "Sometimes",
      }),
      { ...CONFIG, days: "input_select.alarm_days" },
      NOW,
    );
    expect(texts.second).toBe("On");
    expect(texts.line).toBe("On");
  });

  test("no time: nothing to say about the next one", () => {
    const texts = alarmTexts(
      hass({
        "input_boolean.alarm": "off",
        "input_datetime.alarm_time": "unavailable",
      }),
      CONFIG,
      NOW,
    );
    expect(texts.time).toBe("");
    expect(texts.line).toBe("Off");
  });
});

describe("alarmWarning", () => {
  const warns = (
    states: Record<string, string>,
    config: Partial<AlarmConfig>,
    entities?: Record<string, { labels: string[] }>,
  ) =>
    alarmWarning({ ...hass(states), entities } as unknown as HomeAssistant, {
      ...CONFIG,
      ...config,
    });

  test("none of its lamps answers", () => {
    const lights = ["light.a", "light.b"];
    const off = { "light.a": "unavailable", "light.b": "unavailable" };
    expect(warns(off, { lights })).toBe("No lamp reachable");
    expect(warns({ ...off, "light.b": "off" }, { lights })).toBeUndefined();
  });

  test("an empty list is an alarm without lamps", () => {
    expect(warns({}, { lights: [] })).toBeUndefined();
  });

  test("nothing has the label, or only a lamp that's offline", () => {
    const config = { lights_label: "wake" };
    expect(warns({}, config, {})).toBe("No lamp reachable");
    expect(
      warns({ "light.a": "unavailable" }, config, {
        "light.a": { labels: ["wake"] },
      }),
    ).toBe("No lamp reachable");
    expect(
      warns({ "light.a": "on" }, config, { "light.a": { labels: ["wake"] } }),
    ).toBeUndefined();
  });

  test("Home Assistant doesn't tell the labels, or there are no lamps", () => {
    expect(warns({}, { lights_label: "wake" })).toBeUndefined();
    expect(warns({}, {})).toBeUndefined();
  });

  test("the last run went wrong", () => {
    const config = { status: "input_text.status" };
    expect(warns({ "input_text.status": "FOUT: no lamp" }, config)).toBe(
      "FOUT: no lamp",
    );
    expect(warns({ "input_text.status": "Done" }, config)).toBeUndefined();
  });
});
