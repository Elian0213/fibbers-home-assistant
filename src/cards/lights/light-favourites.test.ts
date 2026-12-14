import { describe, expect, test } from "bun:test";

import {
  MAX_FAVOURITES,
  addFavourite,
  parseFavourites,
  removeFavourite,
  sameFavourite,
  serializeFavourites,
  type Favourite,
} from "./light-favourites";

describe("parseFavourites", () => {
  test("reads the compact form", () => {
    expect(parseFavourites("[[2700],[30,90]]")).toEqual([
      { k: 2700 },
      { h: 30, s: 90 },
    ]);
  });
  test("skips malformed entries and rejects non-lists", () => {
    expect(parseFavourites('[[2700],["x"],[1,2,3]]')).toEqual([{ k: 2700 }]);
    expect(parseFavourites("not json")).toBeNull();
    expect(parseFavourites("{}")).toBeNull();
    expect(parseFavourites("[]")).toBeNull();
    expect(parseFavourites(null)).toBeNull();
  });
  test("round-trips through serialize", () => {
    const list: Favourite[] = [{ k: 4000 }, { h: 200, s: 80 }];
    expect(parseFavourites(serializeFavourites(list))).toEqual(list);
  });
  test("a full list fits a 255-char input_text", () => {
    const list: Favourite[] = Array.from({ length: MAX_FAVOURITES }, (_, i) =>
      i % 2 ? { k: 6500 } : { h: 359, s: 100 },
    );
    expect(serializeFavourites(list).length).toBeLessThanOrEqual(255);
  });
});

describe("addFavourite", () => {
  test("ignores a near-duplicate white or colour", () => {
    const list: Favourite[] = [{ k: 2700 }, { h: 30, s: 90 }];
    expect(addFavourite(list, { k: 2800 })).toBe(list);
    expect(addFavourite(list, { h: 31, s: 90 })).toBe(list);
  });
  test("appends a new one and drops the oldest past the cap", () => {
    const full: Favourite[] = Array.from(
      { length: MAX_FAVOURITES },
      (_, i) => ({
        h: i * 25,
        s: 90,
      }),
    );
    const next = addFavourite(full, { k: 6500 });
    expect(next).toHaveLength(MAX_FAVOURITES);
    expect(next[next.length - 1]).toEqual({ k: 6500 });
    expect(next[0]).toEqual(full[1]);
  });
  test("a white never equals a colour", () => {
    expect(sameFavourite({ k: 2700 }, { h: 30, s: 90 })).toBe(false);
  });
});

test("removeFavourite drops one entry", () => {
  expect(removeFavourite([{ k: 1 }, { k: 2 }], 0)).toEqual([{ k: 2 }]);
});
