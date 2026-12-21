import { describe, expect, test } from "bun:test";

import { bankSensors } from "./bank-sensors";

describe("bankSensors", () => {
  const states = {
    "sensor.examplebank_saldo_sam": {},
    "sensor.examplebank_saldo_joint": {},
    "sensor.examplebank_last_sync": {},
    "sensor.other_balance": {},
  };

  test("by translation key and platform in the registry", () => {
    const entities = {
      "sensor.examplebank_saldo_sam": {
        platform: "fibbers_bridge",
        translation_key: "balance",
      },
      "sensor.examplebank_saldo_joint": {
        platform: "fibbers_bridge",
        translation_key: "balance",
      },
      "sensor.other_balance": { platform: "other", translation_key: "balance" },
      "sensor.examplebank_gone": {
        platform: "fibbers_bridge",
        translation_key: "balance",
      },
    };
    expect(bankSensors({ states, entities }, "balance")).toEqual([
      "sensor.examplebank_saldo_joint",
      "sensor.examplebank_saldo_sam",
    ]);
  });

  test("by the English entity id without a registry", () => {
    expect(bankSensors({ states }, "last_sync")).toEqual([
      "sensor.examplebank_last_sync",
    ]);
    expect(bankSensors({ states }, "balance")).toEqual([
      "sensor.other_balance",
    ]);
    expect(bankSensors(undefined, "balance")).toEqual([]);
  });
});
