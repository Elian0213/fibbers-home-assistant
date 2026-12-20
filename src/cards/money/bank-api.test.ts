import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import {
  bankCall,
  cacheKey,
  hasBankApi,
  isFresh,
  watchSignature,
  type CacheEntry,
} from "./bank-api";

const hassWith = (
  send?: (msg: Record<string, unknown>) => Promise<unknown>,
  services = { fibbers_bridge: { bank_query: {} } },
): HomeAssistant =>
  ({
    language: "en",
    services,
    connection: send ? { sendMessagePromise: send } : {},
  }) as unknown as HomeAssistant;

describe("cacheKey", () => {
  test("ignores key order and undefined values", () => {
    expect(
      cacheKey("bank_query", { kinds: ["spend"], range: { days: 7 } }),
    ).toBe(
      cacheKey("bank_query", {
        range: { days: 7 },
        search: undefined,
        kinds: ["spend"],
      }),
    );
  });

  test("differs by command, params and array order", () => {
    const a = cacheKey("bank_query", { group_by: ["day", "shop"] });
    expect(cacheKey("bank_budget", { group_by: ["day", "shop"] })).not.toBe(a);
    expect(cacheKey("bank_query", { group_by: ["shop", "day"] })).not.toBe(a);
    expect(cacheKey("bank_query")).toBe("bank_query:{}");
  });
});

describe("change detection", () => {
  const states = {
    "sensor.household_day_budget": { state: "42.5" },
    "sensor.bank_next_payday": { state: "2027-01-25" },
  };
  const ids = ["sensor.household_day_budget", "sensor.bank_next_payday"];

  test("the signature follows the watched states", () => {
    const sig = watchSignature(states, ids);
    expect(sig).toBe("42.5|2027-01-25");
    expect(
      watchSignature(
        { ...states, "sensor.household_day_budget": { state: "30" } },
        ids,
      ),
    ).not.toBe(sig);
    expect(watchSignature(undefined, ids)).toBe("|");
  });

  test("an entry is fresh while in flight or within the ttl, for the same signature", () => {
    const e = (settled: boolean, at = 1000): CacheEntry => ({
      at,
      sig: "a",
      settled,
      promise: Promise.resolve(),
    });
    expect(isFresh(e(false, 0), "a", 1e9, 30e3)).toBe(true);
    expect(isFresh(e(true), "a", 20e3, 30e3)).toBe(true);
    expect(isFresh(e(true), "a", 40e3, 30e3)).toBe(false);
    expect(isFresh(e(true), "b", 2000, 30e3)).toBe(false);
    expect(isFresh(undefined, "a", 0, 30e3)).toBe(false);
  });
});

describe("client", () => {
  test("feature detection needs the service and the socket", () => {
    expect(hasBankApi(hassWith(async () => ({})))).toBe(true);
    expect(hasBankApi(hassWith())).toBe(false);
    expect(hasBankApi(hassWith(async () => ({}), {} as never))).toBe(false);
    expect(hasBankApi(undefined)).toBe(false);
  });

  test("sends the command type with the params", async () => {
    const sent: Record<string, unknown>[] = [];
    const hass = hassWith(async (msg) => {
      sent.push(msg);
      return { periods: [] };
    });
    expect(await bankCall(hass, "bank_periods", { count: 3 })).toEqual({
      periods: [],
    });
    expect(sent).toEqual([{ type: "fibbers_bridge/bank_periods", count: 3 }]);
  });

  test("a ws error object becomes a readable Error", async () => {
    const hass = hassWith(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- HA's ws rejects with a plain object
      throw { code: "unauthorized", message: "Unauthorized" };
    });
    await expect(bankCall(hass, "bank_query")).rejects.toThrow("Unauthorized");
  });

  test("rejects without the bridge", async () => {
    await expect(bankCall(hassWith(), "bank_query")).rejects.toThrow(Error);
  });
});
