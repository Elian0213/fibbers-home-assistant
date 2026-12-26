import { describe, expect, test } from "bun:test";

import {
  HistoryController,
  lowestBetween,
  onTimes,
  perHour,
  reading,
  segments,
  sharedHistory,
  sparklinePaths,
  timePaths,
  timed,
} from "./history";

describe("sparklinePaths", () => {
  test("spans the full width and pads the extremes off the edges", () => {
    const { line, area } = sparklinePaths([0, 10], 300, 40);
    // min/max padded by 12% of the range → the points sit inside 0..40
    expect(line).toBe("M0.0,36.1 L300.0,3.9");
    expect(area).toBe("M0,40 L0.0,36.1 L300.0,3.9 L300,40 Z");
  });
  test("a flat series draws a mid-height line, not NaN", () => {
    expect(sparklinePaths([5, 5, 5], 100, 10).line).not.toContain("NaN");
  });
});

describe("HistoryController", () => {
  const host = { requestUpdate: () => {} } as never;
  test("a literal series counts as settled", () => {
    const h = new HistoryController(host);
    h.reset([1, 2, 3]);
    expect(h.settled).toBe(true);
    expect(h.series).toEqual([1, 2, 3]);
  });
  test("reset to fetch clears the series and the settled flag", () => {
    const h = new HistoryController(host);
    h.reset([1, 2]);
    h.reset();
    expect(h.series).toBeNull();
    expect(h.settled).toBe(false);
  });
});

describe("sharedHistory", () => {
  const recorder = (answers: (object[] | Error)[]) => {
    const asked: string[] = [];
    const hass = {
      callWS: ({ entity_ids: [id] }: { entity_ids: string[] }) => {
        asked.push(id);
        const answer = answers.shift() ?? [];
        return answer instanceof Error
          ? Promise.reject(answer)
          : Promise.resolve({ [id]: answer });
      },
    } as never;
    return { hass, asked };
  };

  test("the same entity and hours ask the recorder once", async () => {
    const { hass, asked } = recorder([[{ s: "20.5", lu: 10 }]]);
    const tile = await sharedHistory(hass, "sensor.shared_hall", 24);
    const window = await sharedHistory(hass, "sensor.shared_hall", 24);
    expect(asked).toEqual(["sensor.shared_hall"]);
    expect(window).toBe(tile);
    expect(window).toEqual([{ t: 10e3, v: 20.5 }]);
  });

  test("other hours ask again", async () => {
    const { hass, asked } = recorder([[{ s: "1", lu: 1 }]]);
    await sharedHistory(hass, "sensor.shared_attic", 24);
    await sharedHistory(hass, "sensor.shared_attic", 48);
    expect(asked).toHaveLength(2);
  });

  test("after a failure it asks again", async () => {
    const { hass, asked } = recorder([
      new Error("no recorder"),
      [{ s: "3", lu: 1 }],
    ]);
    await expect(
      sharedHistory(hass, "sensor.shared_kitchen", 24),
    ).rejects.toThrow("no recorder");
    expect(await sharedHistory(hass, "sensor.shared_kitchen", 24)).toEqual([
      { t: 1e3, v: 3 },
    ]);
    expect(asked).toHaveLength(2);
  });

  test("an empty answer isn't kept", async () => {
    const { hass, asked } = recorder([[], [{ s: "4", lu: 1 }]]);
    expect(await sharedHistory(hass, "sensor.shared_bedroom", 24)).toEqual([]);
    expect(await sharedHistory(hass, "sensor.shared_bedroom", 24)).toEqual([
      { t: 1e3, v: 4 },
    ]);
    expect(asked).toHaveLength(2);
  });
});

const H = 3600e3;

describe("timed", () => {
  test("gives the time in ms with the value", () => {
    expect(
      timed([
        { s: "20.4", lu: 1000 },
        { s: "20.6", lu: 1060.5 },
      ]),
    ).toEqual([
      { t: 1000e3, v: 20.4 },
      { t: 1060500, v: 20.6 },
    ]);
  });
  test("a state that isn't a number is a point without a value", () => {
    expect(
      timed([
        { s: "20", lu: 1 },
        { s: "unavailable", lu: 2 },
        { s: "", lu: 3 },
      ]),
    ).toEqual([
      { t: 1000, v: 20 },
      { t: 2000, v: null },
      { t: 3000, v: null },
    ]);
  });
});

describe("segments", () => {
  const at = <V extends number | null>(t: number, v: V) => ({ t, v });
  test("a point without a value ends a line", () => {
    expect(
      segments([at(0, 1), at(1, 2), at(2, null), at(3, 4), at(4, 5)]),
    ).toEqual([
      [at(0, 1), at(1, 2)],
      [at(3, 4), at(4, 5)],
    ]);
  });
  test("so does a step longer than the longest allowed", () => {
    expect(segments([at(0, 1), at(H, 2), at(4 * H, 3)], 1.5 * H)).toEqual([
      [at(0, 1), at(H, 2)],
      [at(4 * H, 3)],
    ]);
  });
  test("nothing gives no lines", () => {
    expect(segments([at(0, null)])).toEqual([]);
  });
});

describe("timePaths", () => {
  const range = { from: 0, to: 4 * H, min: 0, max: 10 };
  test("places the points by their time, not by their number", () => {
    const { line } = timePaths(
      [
        { t: 0, v: 0 },
        { t: H, v: 10 },
        { t: 4 * H, v: 0 },
      ],
      400,
      100,
      range,
    );
    expect(line).toBe("M0.0,100.0 L100.0,0.0 L400.0,100.0");
  });
  test("the last value holds until the end", () => {
    const { line } = timePaths(
      [
        { t: 0, v: 0 },
        { t: 2 * H, v: 10 },
      ],
      400,
      100,
      range,
    );
    expect(line).toBe("M0.0,100.0 L200.0,0.0 L400.0,0.0");
  });
  test("a gap in the data is a gap in the line and in the area", () => {
    const { line, area } = timePaths(
      [
        { t: 0, v: 0 },
        { t: H, v: 10 },
        { t: 2 * H, v: null },
        { t: 3 * H, v: 10 },
        { t: 4 * H, v: 0 },
      ],
      400,
      100,
      range,
    );
    expect(line).toBe("M0.0,100.0 L100.0,0.0 M300.0,0.0 L400.0,100.0");
    expect(area).toBe(
      "M0.0,100 L0.0,100.0 L100.0,0.0 L100.0,100 Z M300.0,100 L300.0,0.0 L400.0,100.0 L400.0,100 Z",
    );
  });
  test("it doesn't hold across a gap at the end", () => {
    const { line } = timePaths(
      [
        { t: 0, v: 0 },
        { t: H, v: 10 },
      ],
      400,
      100,
      { ...range, maxStep: 1.5 * H },
    );
    expect(line).toBe("M0.0,100.0 L100.0,0.0");
  });
  test("without a range it pads the extremes like the sparkline", () => {
    const { line } = timePaths(
      [
        { t: 0, v: 0 },
        { t: H, v: 10 },
      ],
      300,
      40,
    );
    expect(line).toBe("M0.0,36.1 L300.0,3.9");
  });
  test("points without usable times are spread evenly", () => {
    const { line } = timePaths(
      [0, 10, 0].map((v) => ({ t: 0, v })),
      300,
      100,
      { min: 0, max: 10 },
    );
    expect(line).toBe("M0.0,100.0 L150.0,0.0 L300.0,100.0");
  });
  test("no values give no path", () => {
    expect(timePaths([], 300, 40)).toEqual({ line: "", area: "" });
  });
});

describe("lowestBetween", () => {
  const points = [
    { t: 0, v: 19 },
    { t: 2 * H, v: 17.5 },
    { t: 5 * H, v: 18 },
    { t: 9 * H, v: 16 },
  ];
  test("the lowest value measured in that time", () => {
    expect(lowestBetween(points, H, 8 * H)).toBe(17.5);
  });
  test("the value from before counts while it still held", () => {
    expect(lowestBetween(points, 6 * H, 8 * H)).toBe(18);
  });
  test("nothing known then gives null", () => {
    expect(lowestBetween(points, -3 * H, -H)).toBeNull();
    expect(lowestBetween([{ t: 0, v: null }], 0, H)).toBeNull();
  });
});

describe("onTimes", () => {
  test("every time it went from off to on", () => {
    expect(
      onTimes([
        { s: "on", lu: 10 },
        { s: "off", lu: 20 },
        { s: "on", lu: 30 },
        { s: "on", lu: 31 },
        { s: "unavailable", lu: 40 },
        { s: "on", lu: 50 },
        { s: "off", lu: 60 },
        { s: "on", lu: 70 },
      ]),
    ).toEqual([30e3, 70e3]);
  });
});

describe("perHour", () => {
  test("counts the times in each hour from the start", () => {
    expect(perHour([0, 10, H, 2.5 * H, 9 * H, -1], 0, 3)).toEqual([2, 1, 1]);
  });
});

describe("reading", () => {
  test("degrees and percent stay against the number, other units get a space", () => {
    expect(reading(undefined, 20.4, "°C")).toBe("20.4°");
    expect(reading(undefined, 86, "%")).toBe("86%");
    expect(reading(undefined, 2, "lx")).toBe("2 lx");
    expect(reading(undefined, 3, "")).toBe("3");
    expect(reading(undefined, 19.6, "°C", 1)).toBe("19.6°");
  });
});
