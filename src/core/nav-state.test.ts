import { describe, expect, test } from "bun:test";

import { activeIndex } from "./nav-state";

const TABS = [
  { path: "/home/start" },
  { path: "/home/lights", match: "prefix" as const },
  { path: "/home/more", pages: ["/home/alarm/", "/home/lights/kitchen"] },
];

describe("activeIndex", () => {
  test("the tab of the page itself", () => {
    expect(activeIndex(TABS, "/home/start")).toBe(0);
    expect(activeIndex(TABS, "/home/more")).toBe(2);
  });

  test("the tab that has the page in `pages`, also before a prefix", () => {
    expect(activeIndex(TABS, "/home/alarm")).toBe(2);
    expect(activeIndex(TABS, "/home/lights/kitchen")).toBe(2);
    expect(activeIndex(TABS, "/home/lights/hall")).toBe(1);
  });

  test("no tab for a page that belongs to none", () => {
    expect(activeIndex(TABS, "/home/system")).toBe(-1);
    expect(activeIndex(TABS, "/home/start/more")).toBe(-1);
  });
});
