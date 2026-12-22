import { describe, expect, test } from "bun:test";
import { html } from "lit";

import {
  actionButton,
  cardTitle,
  emptyState,
  errorState,
  datedRow,
  listRow,
  loadingState,
  pill,
  subLine,
  sumRow,
  usualTone,
  usualWord,
  TONE,
} from "./parts";
import { templateText } from "./template-text";

describe("template text", () => {
  test("reads text and values, not attributes", () => {
    const inner = html`<b class=${"x"}>${"world"}</b>`;
    expect(templateText(html`<p title=${"no"}>Hello ${inner}</p>`)).toBe(
      "Hello world",
    );
    expect(templateText([html`a`, "b", 3])).toBe("a b 3");
  });
});

describe("states", () => {
  test("loading tells screen readers, without text on screen", () => {
    expect(templateText(loadingState("en", 100))).toBe("Loading…");
  });

  test("empty says why in words", () => {
    expect(templateText(emptyState("Nothing yet", 100))).toBe("Nothing yet");
  });

  test("error says what and offers a retry", () => {
    expect(templateText(errorState("en", "It broke", () => {}, 100))).toBe(
      "It broke Try again",
    );
    expect(templateText(errorState("nl", "Kapot", () => {}, 100))).toContain(
      "Opnieuw proberen",
    );
  });
});

describe("pieces", () => {
  test("title, pill and button carry their text", () => {
    expect(templateText(cardTitle("What next?", "aside"))).toBe(
      "What next? aside",
    );
    expect(templateText(pill("On track", "good"))).toBe("On track");
    expect(templateText(actionButton("Open", () => {}))).toBe("Open");
  });

  test("sum and list rows read label then amount", () => {
    expect(templateText(sumRow("Left", "€5", "good", true))).toBe("Left €5");
    expect(templateText(listRow("Rent", "€9", "reserved", "Joint"))).toBe(
      "Rent Joint €9",
    );
    expect(templateText(listRow("Rent", "€9"))).toBe("Rent €9");
    expect(templateText(datedRow("5 Mar", "Rent", "€9", "over", "late"))).toBe(
      "5 Mar Rent late €9",
    );
  });

  test("a comparison with usual in words and its colour", () => {
    expect(usualWord("en", "above")).toBe("above usual");
    expect(usualWord("en", "normal")).toBe("about usual");
    expect(usualWord("en", null)).toBe("still running");
    expect(usualTone("above")).toBe("over");
    expect(usualTone("below")).toBe("good");
    expect(usualTone("above", true)).toBe("good");
    expect(usualTone("below", true)).toBe("over");
    expect(usualTone(null)).toBe("plain");
  });

  test("every tone has a text, fill and soft class", () => {
    Object.values(TONE).forEach((tone) => {
      expect(tone.text).toStartWith("text-");
      expect(tone.fill).toStartWith("bg-");
      expect(tone.soft).toContain("bg-");
    });
  });
});

describe("sub line", () => {
  test("a status asking attention is in its colour, then who", () => {
    const late = subLine("2 days late", "over", "Sam");
    expect(templateText(late)).toBe("2 days late · Sam");
    expect(JSON.stringify(late)).toContain(TONE.over.text);
  });

  test("a plain status or none is just words", () => {
    expect(templateText(subLine("due 7 Mar", "plain", "Sam"))).toBe(
      "due 7 Mar · Sam",
    );
    expect(subLine("", "reserved", "Sam")).toBe("Sam");
    expect(subLine("", "plain")).toBe("");
  });
});
