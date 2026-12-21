import { describe, expect, test } from "bun:test";

import { accountRefs, bankSensors, deviceName } from "./bank-sensors";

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

describe("accounts", () => {
  const hass = {
    states: {
      "sensor.examplebank_joint_balance": {
        attributes: { friendly_name: "Example Bank Joint balance" },
      },
    },
    entities: {
      "sensor.examplebank_joint_balance": {
        platform: "fibbers_bridge",
        translation_key: "balance",
        device_id: "d1",
      },
    },
    devices: { d1: { name: "Example Bank", name_by_user: null } },
  };

  test("the bank an entity belongs to", () => {
    expect(deviceName(hass, "sensor.examplebank_joint_balance")).toBe(
      "Example Bank",
    );
    expect(deviceName(hass, "sensor.unknown")).toBe("");
  });

  test("configured accounts, or every balance sensor", () => {
    const mine = [{ name: "Ours", entity: "sensor.ours" }];
    expect(accountRefs(hass, [...mine, { name: 1 }])).toEqual(mine);
    expect(accountRefs(hass, undefined)).toEqual([
      { name: "Joint balance", entity: "sensor.examplebank_joint_balance" },
    ]);
  });
});
