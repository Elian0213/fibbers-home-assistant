/* ================================================================== *
 * income-rows — the salaries and allowances still to come, one row each,
 * for the card and the window that list them.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";

import { t } from "@shared/i18n";

import type { DayBudget, Income } from "./day-budget";
import type { DialogSpec } from "./dialog";
import { date, signedEuros } from "./format";
import { incomeName } from "./labels";
import { lineRow, pill, TONE } from "./parts";
import { incomeWindow } from "./windows";

const incomeRow = (hl: unknown, i: Income, open: () => void): TemplateResult =>
  lineRow(
    date(hl, i.date),
    incomeName(hl, i),
    signedEuros(hl, i.amount),
    open,
    {
      tone: TONE.good.text,
      mark: i.late
        ? pill(t(hl, "money.bills.group.late"), "reserved")
        : nothing,
    },
  );

/** Every income, the next one first; `open` gets what came in this period. */
export const incomeRows = (
  hl: unknown,
  { incomes, period, today }: DayBudget,
  open: (window: DialogSpec) => void,
): TemplateResult =>
  html`<ul class="m-0 list-none p-0">
    ${incomes.map((i) =>
      incomeRow(hl, i, () =>
        open(
          incomeWindow(hl, {
            start: period?.start ?? today.date,
            end: period?.end ?? today.date,
          }),
        ),
      ),
    )}
  </ul>`;
