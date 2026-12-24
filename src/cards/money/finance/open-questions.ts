/* ================================================================== *
 * open-questions — which questions the Quick questions card has to ask next
 * to the money list. The list asks for the category of a shop, but only has
 * the payments of this pay period.
 * ================================================================== */
import type { FlowItem, Question } from "../bank-api";

/** Without the shops that a payment in `rows`, those of this pay period, asks about. */
export function askedHere(
  questions: Question[],
  rows: Pick<FlowItem, "question">[],
): Question[] {
  const inList = new Set(rows.map((row) => row.question?.id));
  return questions.filter((q) => q.kind !== "category" || !inList.has(q.id));
}
