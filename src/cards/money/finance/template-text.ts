/* ================================================================== *
 * template-text — the visible text of a Lit template, for unit tests:
 * static markup without its tags plus every interpolated value, nested
 * templates and lists included. Attribute values (classes, styles) are
 * left out, so a test reads what a person would read.
 * ================================================================== */
import type { TemplateResult } from "lit";

const isTemplate = (v: unknown): v is TemplateResult =>
  !!v && typeof v === "object" && "strings" in v && "values" in v;

// A value sits inside a tag (an attribute or binding) when the markup before
// it has opened a tag that is not yet closed.
const inTag = (before: string): boolean =>
  before.lastIndexOf("<") > before.lastIndexOf(">");

/** The text a person would read in `v`, whitespace collapsed. */
export function templateText(v: unknown): string {
  if (v == null || typeof v === "boolean" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(templateText).join(" ");
  if (!isTemplate(v)) return typeof v === "object" ? "" : String(v);
  // The markup with a marker for each value that lands in text, tags
  // stripped, then each marker replaced by its value's own text.
  let markup = "";
  v.strings.forEach((s, i) => {
    markup += s;
    if (i < v.values.length && !inTag(markup)) markup += `\uE000${i}\uE000`;
  });
  return markup
    .replace(/<[^>]*>/g, " ")
    .replace(/\uE000(\d+)\uE000/g, (_, i: string) =>
      templateText(v.values[Number(i)]),
    )
    .replace(/\s+/g, " ")
    .trim();
}
