import { describe, expect, test } from "bun:test";

import {
  ahead,
  daysAhead,
  ForecastFeed,
  isDark,
  pictureFor,
  turn,
  type Forecast,
} from "./weather-util";

const NOW = new Date(2031, 2, 3, 21, 20).getTime();
const at = (hour: number, more: Forecast = {}): Forecast => ({
  datetime: new Date(2031, 2, 3, hour).toISOString(),
  ...more,
});

describe("ahead", () => {
  test("only the hours after now, and none without a time", () => {
    const hours = [at(21), at(22), at(23), {}];
    expect(ahead(hours, NOW)).toEqual([at(22), at(23)]);
    expect(ahead(null, NOW)).toEqual([]);
  });
});

describe("turn", () => {
  const hours = [
    at(22, { condition: "pouring" }),
    at(23, { condition: "cloudy" }),
    at(24, { condition: "rainy" }),
  ];
  test("the first dry hour when it rains", () => {
    expect(turn("rainy", hours)).toEqual(hours[1]);
  });
  test("the first wet hour when it's dry", () => {
    expect(turn("sunny", hours)).toEqual(hours[0]);
  });
  test("nothing when it stays as it is", () => {
    expect(turn("snowy", [hours[0], hours[2]])).toBeUndefined();
    expect(turn("cloudy", [])).toBeUndefined();
  });
});

describe("daysAhead", () => {
  test("starts tomorrow", () => {
    const days = [at(12), at(36), at(60)];
    expect(daysAhead(days, NOW)).toEqual([days[1], days[2]]);
    expect(daysAhead(null, NOW)).toEqual([]);
  });
});

describe("isDark", () => {
  const sun = (state: string, rising: number, setting: number) => ({
    state,
    attributes: {
      next_rising: at(rising).datetime,
      next_setting: at(setting).datetime,
    },
  });
  test("after sunset until sunrise", () => {
    const evening = sun("below_horizon", 31, 42);
    expect(isDark(evening, at(23).datetime)).toBe(true);
    expect(isDark(evening, at(32).datetime)).toBe(false);
    const day = sun("above_horizon", 31, 18);
    expect(isDark(day, at(17).datetime)).toBe(false);
    expect(isDark(day, at(19).datetime)).toBe(true);
    expect(isDark(day, at(33).datetime)).toBe(false);
  });
  test("not without a sun", () => {
    expect(isDark(undefined, at(23).datetime)).toBe(false);
  });
});

describe("pictureFor", () => {
  test("the moon at night", () => {
    expect(pictureFor("partlycloudy", true)).toBe(
      "solar:cloudy-moon-bold-duotone",
    );
    expect(pictureFor("partlycloudy", false)).toBe(
      "solar:cloud-sun-bold-duotone",
    );
    expect(pictureFor("rainy", true)).toBe("solar:cloud-rain-bold-duotone");
  });
});

describe("ForecastFeed", () => {
  interface Sent {
    forecast_type: "daily" | "hourly";
  }
  const host = () => ({
    isConnected: true,
    updates: 0,
    addController() {},
    requestUpdate() {
      this.updates += 1;
    },
  });
  const hassWith = (
    subscribe: (cb: (m: unknown) => void, msg: Sent) => Promise<() => void>,
  ) => ({ connection: { subscribeMessage: subscribe } }) as never;
  const settled = () =>
    new Promise((done) => {
      setTimeout(done);
    });

  test("waits, then has what came in", async () => {
    const feed = new ForecastFeed(host() as never, ["daily", "hourly"]);
    const calls: ((m: unknown) => void)[] = [];
    feed.sync(
      hassWith((cb) => {
        calls.push(cb);
        return Promise.resolve(() => {});
      }),
      "weather.home",
    );
    expect(feed.pending).toBe(true);
    calls.forEach((cb) => cb({ forecast: [at(22)] }));
    expect(feed.pending).toBe(false);
    expect(feed.failed).toBe(false);
    expect(feed.data.hourly).toEqual([at(22)]);
  });

  test("one kind that isn't there leaves the other", async () => {
    const feed = new ForecastFeed(host() as never, ["daily", "hourly"]);
    let asked = 0;
    const hass = hassWith((cb, msg) => {
      asked += 1;
      if (msg.forecast_type === "hourly") return Promise.reject(new Error());
      cb({ forecast: [at(36)] });
      return Promise.resolve(() => {});
    });
    feed.sync(hass, "weather.home");
    await settled();
    expect(feed.pending).toBe(false);
    expect(feed.failed).toBe(false);
    feed.sync(hass, "weather.home");
    expect(asked).toBe(2);
  });

  test("failed when nothing could be asked, and asks again", async () => {
    const h = host();
    const feed = new ForecastFeed(h as never, ["daily", "hourly"]);
    let works = false;
    const stopped: string[] = [];
    const hass = hassWith((cb, msg) => {
      if (!works) return Promise.reject(new Error());
      cb({ forecast: [] });
      return Promise.resolve(() => stopped.push(msg.forecast_type));
    });
    feed.sync(hass, "weather.home");
    await settled();
    expect(feed.failed).toBe(true);
    expect(feed.pending).toBe(false);
    expect(h.updates).toBeGreaterThan(0);
    works = true;
    feed.sync(hass, "weather.home");
    await settled();
    expect(feed.failed).toBe(false);
    feed.hostDisconnected();
    expect(stopped.sort()).toEqual(["daily", "hourly"]);
  });

  test("other kinds ask again", async () => {
    const feed = new ForecastFeed(host() as never, ["daily"]);
    const asked: string[] = [];
    const hass = hassWith((_cb, msg) => {
      asked.push(msg.forecast_type);
      return Promise.resolve(() => {});
    });
    feed.sync(hass, "weather.home");
    feed.use(["daily", "hourly"]);
    feed.sync(hass, "weather.home");
    expect(asked).toEqual(["daily", "daily", "hourly"]);
    feed.use(["daily", "hourly"]);
    feed.sync(hass, "weather.home");
    expect(asked.length).toBe(3);
  });
});
