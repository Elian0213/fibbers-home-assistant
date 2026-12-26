import { describe, expect, test } from "bun:test";

import {
  cacheKey,
  isFresh,
  syncChanged,
  syncSignature,
  type CacheEntry,
} from "./store";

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
    expect(cacheKey("money_flow", { group_by: ["day", "shop"] })).not.toBe(a);
    expect(cacheKey("bank_query", { group_by: ["shop", "day"] })).not.toBe(a);
    expect(cacheKey("bank_query")).toBe("bank_query:{}");
  });
});

const lastSync = { platform: "fibbers_bridge", translation_key: "last_sync" };
const entities = {
  "sensor.examplebank_last_sync": lastSync,
  "sensor.examplebank_last_sync_2": lastSync,
};

describe("sync detection", () => {
  const states = {
    "sensor.examplebank_last_sync": { state: "2031-03-04T08:00:00+00:00" },
    "sensor.examplebank_last_sync_2": { state: "2031-03-04T08:05:00+00:00" },
    "sensor.household_day_budget": { state: "12" },
  };

  test("the signature follows only the banks' last-sync sensors", () => {
    const sig = syncSignature({ states, entities });
    expect(sig).toContain("sensor.examplebank_last_sync=");
    expect(sig).toContain("sensor.examplebank_last_sync_2=");
    expect(sig).not.toContain("day_budget");
    expect(
      syncSignature({
        entities,
        states: { ...states, "sensor.household_day_budget": { state: "40" } },
      }),
    ).toBe(sig);
    expect(
      syncSignature({
        entities,
        states: {
          ...states,
          "sensor.examplebank_last_sync": {
            state: "2031-03-04T12:00:00+00:00",
          },
        },
      }),
    ).not.toBe(sig);
    expect(syncSignature(undefined)).toBe("");
  });

  test("in the registry, by the bridge's key, in any language", () => {
    const dutch = {
      states: {
        "sensor.examplebank_laatst_opgehaald": { state: "a" },
        "sensor.examplebank_saldo_joint": { state: "12" },
      },
      entities: {
        "sensor.examplebank_laatst_opgehaald": {
          platform: "fibbers_bridge",
          translation_key: "last_sync",
        },
        "sensor.examplebank_saldo_joint": {
          platform: "fibbers_bridge",
          translation_key: "balance",
        },
      },
    };
    expect(syncSignature(dutch)).toBe("sensor.examplebank_laatst_opgehaald=a");
  });

  test("an entry is fresh until a bank syncs", () => {
    const e: CacheEntry = {
      sig: "a",
      settled: true,
      promise: Promise.resolve(),
    };
    expect(isFresh(e, "a")).toBe(true);
    expect(isFresh({ ...e, settled: false }, "a")).toBe(true);
    expect(isFresh(e, "b")).toBe(false);
    expect(isFresh(undefined, "a")).toBe(false);
  });
});

describe("sync between pushes", () => {
  const at = (when: string) => ({
    entities,
    states: { "sensor.examplebank_last_sync": { state: when } },
  });

  test("true only when a last-sync sensor moved", () => {
    expect(syncChanged(at("a"), at("a"))).toBe(false);
    expect(syncChanged(at("a"), at("b"))).toBe(true);
    expect(syncChanged(undefined, at("a"))).toBe(true);
  });
});
