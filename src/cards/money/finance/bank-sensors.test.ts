import { describe, expect, test } from "bun:test";

import {
  accountRefs,
  accountsOf,
  accountsProblem,
  bankSensors,
  connections,
  deviceName,
  readsUsed,
} from "./bank-sensors";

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

  test("the accounts read through one bank connection", () => {
    const two = {
      ...hass,
      entities: {
        ...hass.entities,
        "sensor.examplebank_last_sync": { device_id: "d1" },
        "sensor.examplebank_sam_balance": { device_id: "d2" },
      },
    };
    const mine = [
      { name: "Joint", entity: "sensor.examplebank_joint_balance" },
      { name: "Sam", entity: "sensor.examplebank_sam_balance" },
    ];
    expect(accountsOf(two, "sensor.examplebank_last_sync", mine)).toEqual([
      "Joint",
    ]);
    expect(accountsOf(two, "sensor.unknown", mine)).toEqual([]);
  });

  test("accounts must be a list", () => {
    expect(accountsProblem(undefined)).toBeNull();
    expect(accountsProblem([])).toBeNull();
    expect(accountsProblem("Joint")).toContain("list");
  });

  test("configured accounts, or every balance sensor", () => {
    const mine = [{ name: "Ours", entity: "sensor.ours" }];
    expect(accountRefs(hass, [...mine, { name: 1 }])).toEqual(mine);
    expect(accountRefs(hass, undefined)).toEqual([
      { name: "Joint balance", entity: "sensor.examplebank_joint_balance" },
    ]);
  });
});

describe("connections", () => {
  const sensor = (state: string, attributes: object = {}) => ({
    state,
    attributes,
  });
  const entity = (key: string, device: string) => ({
    platform: "fibbers_bridge",
    translation_key: key,
    device_id: device,
  });
  const devices = {
    d1: { name: "Example Bank" },
    d2: { name: "Example Bank" },
  };
  const entities = {
    "sensor.a_last_sync": entity("last_sync", "d1"),
    "sensor.b_last_sync": entity("last_sync", "d2"),
    "sensor.a_reads_today": entity("reads_today", "d1"),
    "sensor.b_reads_today": entity("reads_today", "d2"),
    "sensor.joint_balance": entity("balance", "d1"),
  };

  test("the bank and person as the bridge says, the last read first", () => {
    const hass = {
      entities,
      devices,
      states: {
        "sensor.a_last_sync": sensor("2031-03-02T08:00:00Z", {
          bank: "Example Bank",
          person: "Robin",
          last_error: "Too many requests",
        }),
        "sensor.b_last_sync": sensor("2031-03-03T08:00:00Z", {
          bank: "Example Bank",
          person: "Sam",
        }),
      },
    };
    expect(connections(hass, [])).toEqual([
      {
        bank: "Example Bank",
        who: "Sam",
        readAt: "2031-03-03T08:00:00Z",
        error: "",
      },
      {
        bank: "Example Bank",
        who: "Robin",
        readAt: "2031-03-02T08:00:00Z",
        error: "Too many requests",
      },
    ]);
  });

  test("without a person, by the accounts it reads", () => {
    const hass = {
      entities,
      devices,
      states: { "sensor.a_last_sync": sensor("unknown") },
    };
    const accounts = [{ name: "Joint", entity: "sensor.joint_balance" }];
    expect(connections(hass, accounts)).toEqual([
      { bank: "Example Bank", who: "Joint", readAt: "", error: "" },
    ]);
  });

  test("the reads of the most used connection", () => {
    const states = {
      "sensor.a_last_sync": sensor("", { reads_used: 1, reads_per_day: 6 }),
      "sensor.b_last_sync": sensor("", { reads_used: 3, reads_per_day: 5 }),
    };
    expect(readsUsed({ entities, devices, states })).toEqual({
      used: 3,
      of: 5,
    });
  });

  test("an older bridge counts them in its own sensors, or not at all", () => {
    const counted = {
      "sensor.a_last_sync": sensor(""),
      "sensor.a_reads_today": sensor("2"),
      "sensor.b_reads_today": sensor("0"),
    };
    expect(readsUsed({ entities, devices, states: counted })).toEqual({
      used: 2,
      of: 4,
    });
    expect(
      readsUsed({
        entities,
        devices,
        states: { "sensor.a_last_sync": sensor("") },
      }),
    ).toBeNull();
  });
});
