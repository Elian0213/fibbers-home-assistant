import { afterEach, describe, expect, test } from "bun:test";

import { MonthSelection, selectedMonth, selectMonth } from "./month";

describe("selected month per group", () => {
  const listeners: (() => void)[] = [];
  afterEach(() => listeners.splice(0).forEach((off) => off()));

  // A minimal host: counts the updates the controller asks for.
  function host() {
    const h = {
      updates: 0,
      addController(c: { hostConnected(): void; hostDisconnected(): void }) {
        c.hostConnected();
        listeners.push(() => c.hostDisconnected());
      },
      removeController() {},
      requestUpdate() {
        h.updates += 1;
      },
      updateComplete: Promise.resolve(true),
    };
    return h;
  }

  test("a selection reaches the cards of the same group only", () => {
    const a = host();
    const b = host();
    const other = host();
    const ma = new MonthSelection(a, () => "past");
    const mb = new MonthSelection(b, () => "past");
    const mo = new MonthSelection(other, () => "elsewhere");
    ma.select("2031-02");
    expect(selectedMonth("past")).toBe("2031-02");
    expect(a.updates).toBe(1);
    expect(b.updates).toBe(1);
    expect(other.updates).toBe(0);
    expect(mb.value).toBe("2031-02");
    expect(mo.value).toBeUndefined();
  });

  test("selecting the same month again changes nothing", () => {
    const a = host();
    const m = new MonthSelection(a, () => "same");
    selectMonth("same", "2031-01");
    selectMonth("same", "2031-01");
    expect(a.updates).toBe(1);
    expect(m.value).toBe("2031-01");
  });
});
