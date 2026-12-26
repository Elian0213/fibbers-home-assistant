import { describe, expect, test } from "bun:test";

import { STAGES } from "./goal-circle";
import examples from "./fixtures/plan-page.json";
import {
  arcPath,
  LABEL_HEIGHT,
  placeLabels,
  type Label,
  type PlacedLabel,
} from "./ring";

const MONTHS = {
  en: "Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec".split(" "),
  nl: "jan feb mrt apr mei jun jul aug sep okt nov dec".split(" "),
};

const labels = (count: number, saved: number, months: string[]): Label[] =>
  Array.from({ length: count }, (_, i) => ({
    text: `${20 + (i % 9)} ${months[(i + 2) % 12]}`,
    at: saved + ((1 - saved) * (i + 0.5)) / count,
  }));

const overlap = (a: PlacedLabel, b: PlacedLabel): boolean =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + LABEL_HEIGHT &&
  b.top < a.top + LABEL_HEIGHT;

describe("the dates around the circle", () => {
  STAGES.forEach(([, stage]) => {
    Object.entries(MONTHS).forEach(([lang, months]) => {
      test(`never overlap or get cut off, ${stage.width} px, ${lang}`, () => {
        for (let count = 1; count <= 24; count += 1)
          for (let pct = 0; pct < 100; pct += 1) {
            const placed = placeLabels(
              labels(count, pct / 100, months),
              stage,
              8,
            );
            expect(placed.length).toBeGreaterThan(0);
            expect([1, 2, count]).toContain(placed.length);
            placed.forEach((l, i) => {
              expect(l.left).toBeGreaterThanOrEqual(0);
              expect(l.top).toBeGreaterThanOrEqual(0);
              expect(l.left + l.width).toBeLessThanOrEqual(stage.width);
              expect(l.top + LABEL_HEIGHT).toBeLessThanOrEqual(stage.height);
              expect(placed.slice(i + 1).some((o) => overlap(l, o))).toBe(
                false,
              );
            });
          }
      });
    });
  });

  test("of the example all fit; on the narrowest card not with Sept", () => {
    const { balance, goal, plan } = examples.savings;
    let from = balance;
    const dates = plan.map(({ date, after }) => {
      const at = (from + after) / 2 / goal;
      from = after;
      const [, month, day] = date.split("-").map(Number);
      return { at, day, month };
    });
    Object.entries(MONTHS).forEach(([lang, months]) => {
      const found = STAGES.map(
        ([, stage]) =>
          placeLabels(
            dates.map(({ at, day, month }) => ({
              at,
              text: `${day} ${months[month - 1]}`,
            })),
            stage,
            8,
          ).length,
      );
      expect(found).toEqual(lang === "en" ? [8, 8, 2, 2] : [8, 8, 8, 8]);
    });
  });

  test("more than eight: the next one and the last one", () => {
    const placed = placeLabels(labels(9, 0.1, MONTHS.en), STAGES[0][1], 8);
    expect(placed.map((l) => l.text)).toEqual(["20 Mar", "28 Nov"]);
  });

  test("none for no slices", () => {
    expect(placeLabels([], STAGES[0][1], 8)).toEqual([]);
  });
});

describe("an arc", () => {
  const size = { size: 100, stroke: 10 };
  const path = (from: number, to: number) =>
    arcPath({ from, to, color: "" }, size);

  test("more than half goes the long way round", () => {
    expect(path(0, 0.75)).toContain(" 0 1 1 ");
    expect(path(0, 0.25)).toContain(" 0 0 1 ");
  });

  test("a tiny one still has a length", () => {
    const [from, to] = path(0.25, 0.252).split(/A.* 1 /);
    expect(from.slice(1)).not.toBe(to);
  });
});
