import { describe, expect, test } from "bun:test";
import { html } from "lit";

import {
  actionButton,
  cardTitle,
  emptyState,
  errorState,
  loadingState,
  pill,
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

  test("every tone has a text, fill and soft class", () => {
    Object.values(TONE).forEach((tone) => {
      expect(tone.text).toStartWith("text-");
      expect(tone.fill).toStartWith("bg-");
      expect(tone.soft).toContain("bg-");
    });
  });
});
