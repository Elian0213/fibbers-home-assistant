import { describe, expect, test } from "bun:test";

import {
  approvals,
  accountRefs,
  accountsOf,
  accountsProblem,
  bankSensors,
  connections,
  deviceName,
  readsUsed,
  type Registries,
} from "./bank-sensors";

describe("bankSensors", () => {
  const states = {
    "sensor.examplebank_saldo_sam": {},
    "sensor.examplebank_saldo_joint": {},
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

  test("none without the registry", () => {
    expect(bankSensors({ states }, "balance")).toEqual([]);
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
      states: {
        "sensor.a_last_sync": sensor("unknown", {
          bank: "Example Bank",
          person: null,
        }),
      },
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
});

describe("approvals: which connection needs someone at the bank", () => {
  const NOW = Date.parse("2031-03-03T12:00:00Z");
  const home = (
    needs: boolean,
    {
      until = "",
      error = null as string | null,
      read = "2031-03-01T08:12:00Z",
    },
  ): Registries => ({
    states: {
      "sensor.a_last_sync": {
        state: read,
        attributes: {
          bank: "Example Bank",
          person: "Robin",
          needs_approval: needs,
          last_error: error,
        },
      },
      "sensor.a_ends": { state: until || "unknown" },
    },
    entities: {
      "sensor.a_last_sync": {
        platform: "fibbers_bridge",
        translation_key: "last_sync",
        device_id: "a",
      },
      "sensor.a_ends": {
        platform: "fibbers_bridge",
        translation_key: "valid_until",
        device_id: "a",
      },
    },
  });
  const one = { bank: "Example Bank", who: "Robin" };

  test("none while the bridge doesn't ask for it", () => {
    expect(approvals(home(false, {}), NOW)).toEqual([]);
    expect(approvals(home(false, { error: "timeout" }), NOW)).toEqual([]);
    expect(approvals(undefined, NOW)).toEqual([]);
  });

  test("access that ends soon", () => {
    const until = "2031-03-08T09:00:00Z";
    expect(approvals(home(true, { until }), NOW)).toEqual([
      { ...one, stopped: false, at: until },
    ]);
  });

  test("access that ended, or a bank that refuses: since the last read", () => {
    const at = "2031-03-01T08:12:00Z";
    expect(
      approvals(home(true, { until: "2031-03-02T09:00:00Z" }), NOW),
    ).toEqual([{ ...one, stopped: true, at }]);
    expect(
      approvals(
        home(true, { until: "2031-08-01T09:00:00Z", error: "refused" }),
        NOW,
      ),
    ).toEqual([{ ...one, stopped: true, at }]);
  });

  test("another error in the last week doesn't mean it stopped", () => {
    const until = "2031-03-08T09:00:00Z";
    expect(approvals(home(true, { until, error: "timeout" }), NOW)).toEqual([
      { ...one, stopped: false, at: until },
    ]);
  });

  test("refused, and Home Assistant started again since: no error is known", () => {
    expect(
      approvals(home(true, { until: "2031-06-08T09:00:00Z" }), NOW),
    ).toEqual([{ ...one, stopped: true, at: "2031-03-01T08:12:00Z" }]);
  });

  test("never read, and no end known", () => {
    expect(approvals(home(true, { read: "unknown" }), NOW)).toEqual([
      { ...one, stopped: true, at: "" },
    ]);
  });
});
