/* ================================================================== *
 * fibbers-finance-left — what was left in one month of the Past page, as a
 * sum: what came in, minus what was spent and moved to savings. Money paid
 * back and other savings pots have a line when there was any. From the
 * spending table every Past card shares.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { LeftPart } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { exactEuros, signedEuros } from "../finance/format";
import { sectionNote, sumRow } from "../finance/parts";
import {
  readMonths,
  spendingRequest,
  type Basis,
  type SpendingMonth,
} from "../finance/spending";
import { BridgeQuery } from "../finance/store";

export interface LeftDialogConfig extends DialogBodyConfig {
  /** The first day of the month the Past page shows. */
  start: string;
  basis?: Basis;
  count?: number;
}

// The lines in the order of the sum, and their words.
const LINES: [LeftPart, string][] = [
  ["income", "money.summary.came_in"],
  ["reimbursed", "money.left.paid_back"],
  ["spent", "money.summary.spent"],
  ["savings", "money.accounts.savings"],
  ["other_pots", "money.calc.line.own_accounts"],
];

const ONLY_WHEN_ANY: LeftPart[] = ["reimbursed", "other_pots"];

/** The sum behind what was left. */
@customElement("fibbers-finance-left")
export class FibbersFinanceLeft extends DialogBody<LeftDialogConfig> {
  private _table = new BridgeQuery(this, () =>
    this.config
      ? [
          "spending_table",
          spendingRequest(this.config.basis, this.config.count),
        ]
      : null,
  );

  /** None: the window follows its query. */
  protected watched(): string[] {
    return [];
  }

  /** The lines, then what they add up to. */
  protected content(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const month = readMonths(table).find(
        (m) => m.start === this.config.start,
      );
      return month?.leftSum
        ? this._sum(month, month.leftSum)
        : this.empty(t(this.hass, "money.past.empty"));
    });
  }

  private _sum(
    { spent, left }: SpendingMonth,
    sum: Record<LeftPart, number>,
  ): TemplateResult {
    const hl = this.hass;
    const total = left ?? 0;
    // Elsewhere on the page a bill counts in the month it was for.
    const otherDays = Math.round(spent) !== Math.round(-sum.spent);
    return html`<div class="grid grid-cols-1 gap-3">
        ${LINES.filter(
          ([part]) => sum[part] || !ONLY_WHEN_ANY.includes(part),
        ).map(([part, label]) =>
          sumRow(t(hl, label), signedEuros(hl, sum[part], true)),
        )}
        ${sumRow(
          t(hl, "money.summary.left"),
          exactEuros(hl, total),
          total < 0 ? "over" : "good",
          true,
        )}
      </div>
      ${otherDays ? sectionNote(t(hl, "money.left.paid_on")) : ""}`;
  }
}
