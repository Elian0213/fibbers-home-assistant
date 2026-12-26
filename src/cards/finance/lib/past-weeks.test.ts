import { beforeEach, describe, expect, test } from "bun:test";

import type { HassEntity, HomeAssistant } from "@/types/home-assistant";

import type { DaysResult } from "../bank-api";
import { PastWeeks, SLOW_MS } from "./past-weeks";

const wait = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms);
  });
const settle = () => wait(0);

const answer = (start: string, first = "2031-01-30"): DaysResult => ({
  days: [
    {
      date: start,
      spent: 10,
      complete: true,
      budget: null,
      within: null,
      categories: [],
      unbooked: 0,
    },
  ],
  first_day: first,
  currency: "EUR",
});

/** A card with a bridge whose answers wait until they are let go. */
function setup() {
  const asked: string[] = [];
  const waiting = new Map<
    string,
    { resolve: (r: DaysResult) => void; reject: (e: unknown) => void }
  >();
  let today = "2031-03-03";
  let sensor = {} as HassEntity;
  let updates = 0;
  const hass = {
    locale: { language: "en" },
    services: { fibbers_bridge: { bank_query: {} } },
    connection: {
      sendMessagePromise: ({ start }: { start: string }) => {
        asked.push(start);
        return new Promise((resolve, reject) => {
          waiting.set(start, { resolve, reject });
        });
      },
    },
  } as unknown as HomeAssistant;
  const host = {
    hass,
    addController: () => {},
    removeController: () => {},
    requestUpdate: () => {
      updates += 1;
    },
    updateComplete: Promise.resolve(true),
  };
  const weeks = new PastWeeks(host, () => ({ sensor, today }));
  const render = () => {
    weeks.hostUpdate();
    return weeks.view;
  };
  return {
    weeks,
    asked,
    render,
    updates: () => updates,
    change: (day = today) => {
      today = day;
      sensor = {} as HassEntity;
    },
    give: async (start: string, result = answer(start)) => {
      waiting.get(start)!.resolve(result);
      await settle();
    },
    refuse: async (start: string, code: string) => {
      waiting.get(start)!.reject({ code, message: "no" });
      await settle();
    },
  };
}

let page: ReturnType<typeof setup>;
beforeEach(() => {
  page = setup();
  page.render();
});

const step = (back: number) => {
  page.weeks.go(back);
  return page.render();
};

describe("loading", () => {
  test("starts at the next seven days, without a call", () => {
    expect(page.weeks.view).toEqual({ state: "ready", back: 0, result: null });
    expect(page.asked).toEqual([]);
  });

  test("the week before is there in advance after a step back", async () => {
    step(1);
    await page.give("2031-02-24");
    expect(page.render().state).toBe("ready");
    expect(page.asked).toEqual(["2031-02-24", "2031-02-17"]);
    await page.give("2031-02-17");
    expect(step(2).state).toBe("ready");
  });

  test("keeps the old days while it loads, and grey ones when that is slow", async () => {
    const view = step(1);
    expect(view).toMatchObject({ state: "loading", old: { back: 0 } });
    await wait(SLOW_MS + 20);
    expect(page.render()).toEqual({ state: "loading", back: 1, old: null });
    await page.give("2031-02-24");
    expect(page.render().state).toBe("ready");
  });

  test("only the last view counts when tapping fast", async () => {
    step(1);
    step(2);
    step(3);
    await page.give("2031-02-10");
    const view = page.render();
    expect(view).toMatchObject({ state: "ready", back: 3 });
    // The ones passed by come in later and change nothing.
    await page.give("2031-02-24");
    await page.give("2031-02-17");
    expect(page.render()).toEqual(view);
  });

  test("a failed week can be asked again, and the arrows still work", async () => {
    step(1);
    await page.refuse("2031-02-24", "timeout");
    expect(page.render()).toEqual({ state: "failed", back: 1 });
    expect(step(0).state).toBe("ready");
    step(1);
    page.weeks.retry();
    expect(page.render().state).toBe("loading");
    await page.give("2031-02-24");
    expect(page.render().state).toBe("ready");
  });
});

describe("the ends", () => {
  test("not past the first payments, nor past today", async () => {
    step(1);
    await page.give("2031-02-24", answer("2031-02-24", "2031-02-20"));
    page.render();
    expect(page.weeks.oldest).toBe(false);
    await page.give("2031-02-17", answer("2031-02-17", "2031-02-20"));
    step(2);
    expect(page.weeks.oldest).toBe(true);
    step(3);
    expect(page.weeks.back).toBe(2);
    expect(page.asked).toHaveLength(2);
    step(-1);
    expect(page.weeks.back).toBe(2);
  });
});

describe("while the page is open", () => {
  test("a change of the sensor loads the days again, without a blank in between", async () => {
    step(1);
    await page.give("2031-02-24");
    page.render();
    page.change();
    expect(page.render()).toMatchObject({ state: "ready", back: 1 });
    expect(page.asked.filter((start) => start === "2031-02-24")).toHaveLength(
      2,
    );
  });

  test("at midnight the view moves along with today", async () => {
    step(1);
    await page.give("2031-02-24");
    page.change("2031-03-04");
    expect(page.render().back).toBe(1);
    expect(page.asked).toContain("2031-02-25");
  });

  test("it starts at the next seven days when the page opens again", async () => {
    step(1);
    page.weeks.hostConnected();
    expect(page.render().back).toBe(0);
  });
});
