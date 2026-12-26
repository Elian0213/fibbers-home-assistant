import { expect, test } from "bun:test";

import { addDays, daysBetween } from "./bank-format";

test("day arithmetic across month, year and DST", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2026-03-29", -1)).toBe("2026-03-28");
  expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
});
