import { describe, expect, test } from "bun:test";

import { rowProblem } from "./list-config";

describe("a row that can't work says why", () => {
  test.each([
    [{ kind: "alarm" }, "time"],
    [{ kind: "needs_you" }, "checks"],
    [{ kind: "backup" }, "entity"],
    [{ kind: "clock" }, "kind"],
    [{ window: "house" }, "window"],
    [{ domain: "light" }, "domain"],
    [{ control: "dial" }, "control"],
    [
      {
        kind: "alarm",
        time: "input_datetime.a",
        lights: [],
        lights_label: "a",
      },
      "lights_label",
    ],
    [null, "row"],
  ])("%p", (row: unknown, option: string) => {
    expect(rowProblem(row as never)).toContain(option);
  });

  test("and one that can says nothing", () => {
    expect(rowProblem({ entity: "sensor.a" })).toBeUndefined();
    expect(rowProblem({ name: "System" })).toBeUndefined();
    expect(
      rowProblem({ kind: "alarm", time: "input_datetime.alarm" }),
    ).toBeUndefined();
  });
});
