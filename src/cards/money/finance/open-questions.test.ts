import { describe, expect, test } from "bun:test";

import type { FlowItem, Question } from "../bank-api";
import { askedHere } from "./open-questions";

const shop = (id: string, name: string): Question => ({
  id,
  kind: "category",
  name,
  total: 38.4,
  count: 4,
});
const OWN: Question = {
  id: "own",
  kind: "own_account",
  name: "Rainy Fund",
  total: 240,
  count: 4,
};
const row = (question: FlowItem["question"]) => ({ question }) as FlowItem;
const KIOSK = shop("kiosk", "Corner Kiosk");
const STALL = shop("stall", "Market Stall");

describe("the questions next to the money list", () => {
  test("a shop with a payment in this pay period is asked there", () => {
    const rows = [row(null), row({ id: "kiosk", name: "Corner Kiosk" })];
    expect(askedHere([OWN, KIOSK, STALL], rows)).toEqual([OWN, STALL]);
  });

  test("without payments in this pay period every shop is asked here", () => {
    expect(askedHere([OWN, KIOSK], [])).toEqual([OWN, KIOSK]);
    expect(askedHere([KIOSK, STALL], [row(null)])).toEqual([KIOSK, STALL]);
  });

  test("other questions always are", () => {
    expect(askedHere([OWN], [row({ id: "own", name: "" })])).toEqual([OWN]);
  });
});
