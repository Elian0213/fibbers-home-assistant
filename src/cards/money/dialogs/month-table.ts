/* ================================================================== *
 * fibbers-finance-month-table — every category month by month, as a
 * table: what each took, coloured when the bridge calls it above or below
 * usual, the usual month at the end, the total and the savings beneath.
 * It opens in the wide dialog and scrolls sideways on a phone.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx } from "@shared/variants";

import type { SpendingLine } from "../bank-api";
import { DialogBody } from "../finance/dialog-body";
import type { FinanceCardConfig } from "../finance/finance-card";
import { euros, signedEuros } from "../finance/format";
import { TONE, usualTone, usualWord } from "../finance/parts";
import { columnLabel } from "../finance/past-card";
import { readMonths, spendingRequest, type Basis } from "../finance/spending";
import { BridgeQuery } from "../finance/store";

export interface MonthTableConfig extends FinanceCardConfig {
  basis?: Basis;
  count?: number;
}

const CELL = "border-b border-line px-2.5 py-2 text-right tabular-nums";
const HEAD =
  "sticky left-0 border-b border-line bg-card px-2.5 py-2 text-left font-medium";

/** Categories × months, with the usual month. */
@customElement("fibbers-finance-month-table")
export class FibbersFinanceMonthTable extends DialogBody<MonthTableConfig> {
  private _table = new BridgeQuery(this, () =>
    this.config
      ? [
          "spending_table",
          spendingRequest(this.config.basis, this.config.count),
        ]
      : null,
  );

  /** None: the dialog follows its query. */
  protected watched(): string[] {
    return [];
  }

  /** The table, scrolling sideways when it is wider than the dialog. */
  protected content(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const hl = this.hass;
      const basis = this.config.basis ?? "month";
      const months = readMonths(table);
      if (!months.length) return this.empty(t(hl, "money.past.empty"));
      // A region the keyboard can scroll, since the table is wider than a phone.
      return html`<div
        class="fib-scroll overflow-x-auto rounded-[8px] focus-visible:outline-2 focus-visible:outline-accent"
        tabindex="0"
        role="region"
        aria-label=${t(hl, "money.table.caption")}
      >
        <table
          class="w-full border-separate border-spacing-0 text-[13.5px] text-ink"
        >
          <caption class="sr-only">
            ${t(hl, "money.table.caption")}
          </caption>
          <thead>
            <tr>
              <th scope="col" class="${HEAD}">
                ${t(hl, "money.table.category")}
              </th>
              ${months.map(
                (m) =>
                  html`<th
                    scope="col"
                    class="${cx(CELL, "font-medium text-ink2")}"
                  >
                    ${columnLabel(hl, basis, m)}
                  </th>`,
              )}
              <th scope="col" class="${cx(CELL, "font-medium text-ink2")}">
                ${t(hl, "money.table.usual")}
              </th>
            </tr>
          </thead>
          <tbody>
            ${table.rows.map((r) => this._row(r.label, r))}
            ${this._row(t(hl, "money.table.total"), table.total, "font-bold")}
            ${this._row(t(hl, "money.table.saved"), table.savings, "", true)}
          </tbody>
        </table>
      </div>`;
    });
  }

  private _row(
    label: string,
    line: SpendingLine,
    cls = "",
    saving = false,
  ): TemplateResult {
    const hl = this.hass;
    const money = (n: number): string =>
      saving ? signedEuros(hl, n) : euros(hl, n);
    return html`<tr class="${cls}">
      <th scope="row" class="${HEAD}">${label}</th>
      ${line.values.map((v, i) => {
        const flag = line.flags[i] ?? null;
        const tone = usualTone(flag, saving);
        // Colour alone would hide the comparison from a screen reader.
        const said =
          flag && flag !== "normal"
            ? html`<span class="sr-only">, ${usualWord(hl, flag)}</span>`
            : "";
        return html`<td class="${cx(CELL, TONE[tone].text)}">
          ${money(v)}${said}
        </td>`;
      })}
      <td class="${cx(CELL, "text-ink2")}">${money(line.average)}</td>
    </tr>`;
  }
}
