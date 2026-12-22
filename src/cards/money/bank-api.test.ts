import { describe, expect, test } from "bun:test";

import type { HomeAssistant } from "@/types/home-assistant";

import {
  asksQuestions,
  bankCall,
  hasBankApi,
  isUnauthorized,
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

describe("client", () => {
  test("feature detection needs the service and the socket", () => {
    expect(hasBankApi(hassWith(async () => ({})))).toBe(true);
    expect(hasBankApi(hassWith())).toBe(false);
    expect(hasBankApi(hassWith(async () => ({}), {} as never))).toBe(false);
    expect(hasBankApi(undefined)).toBe(false);
  });

  test("a bridge asks the questions itself when it has the service", () => {
    const send = async () => ({});
    const withService = {
      fibbers_bridge: { bank_query: {}, bank_questions: {} },
    };
    expect(asksQuestions(hassWith(send, withService))).toBe(true);
    expect(asksQuestions(hassWith(send))).toBe(false);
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
    const e = await bankCall(hass, "bank_query").catch((x: unknown) => x);
    expect(isUnauthorized(e)).toBe(true);
  });

  test("only an unauthorized reply counts as admin-only", () => {
    expect(isUnauthorized({ code: "unauthorized" })).toBe(true);
    expect(
      isUnauthorized(new Error("x", { cause: { code: "not_found" } })),
    ).toBe(false);
    expect(isUnauthorized(new Error("x"))).toBe(false);
    expect(isUnauthorized(null)).toBe(false);
  });

  test("rejects without the bridge", async () => {
    await expect(bankCall(hassWith(), "bank_query")).rejects.toThrow(Error);
  });
});
