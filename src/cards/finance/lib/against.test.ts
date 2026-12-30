import { describe, expect, test } from "bun:test";

import { againstShares } from "./against";

describe("a category's bar next to usual", () => {
  test("less, or something left: up to where it is", () => {
    expect(againstShares(234, { is: "less", amount: 194 })).toEqual({
      share: 234 / 428,
      over: 0,
    });
    expect(againstShares(371, { is: "left", amount: 57, usual: 428 })).toEqual({
      share: 371 / 428,
      over: 0,
    });
  });

  test("more: full, with what is over apart", () => {
    const { share, over } = againstShares(215, { is: "over", amount: 35 });
    expect(share).toBeCloseTo(180 / 215);
    expect(over).toBeCloseTo(35 / 215);
    expect(againstShares(173, { is: "more", amount: 45 }).over).toBeCloseTo(
      45 / 173,
    );
  });

  test("usual, or without a usual: full", () => {
    expect(againstShares(845, { is: "usual" })).toEqual({ share: 1, over: 0 });
    expect(againstShares(20, null)).toEqual({ share: 1, over: 0 });
  });

  test("nothing yet, and money back: empty", () => {
    expect(
      againstShares(0, { is: "due", amount: 845, date: "2031-03-07" }),
    ).toEqual({ share: 0, over: 0 });
    expect(againstShares(0, null).share).toBe(0);
    expect(againstShares(-25, null).share).toBe(0);
  });
});
