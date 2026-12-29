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
  ])("%p", (row, option) => {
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
