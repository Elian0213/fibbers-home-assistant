/* ================================================================== *
 * fibbers-finance-category — one category of the Past page: what it took
 * each month against its usual, and the shops it went to in the month
 * shown. The months come from the spending table every Past card shares;
 * the shops from `bank_query`, which only an admin may ask.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import { isUnauthorized } from "../bank-api";
import { DialogBody } from "../finance/dialog-body";
import type { FinanceCardConfig } from "../finance/finance-card";
import { euros } from "../finance/format";
import { listRow, usualTone, usualWord } from "../finance/parts";
import { columnName } from "../finance/past-card";
import {
  categoryMonths,
  readMonths,
  spendingRequest,
  type Basis,
} from "../finance/spending";
import { BridgeQuery } from "../finance/store";

export interface CategoryDialogConfig extends FinanceCardConfig {
  category: string;
  /** The month the Past page shows, and its first and last day. */
  start: string;
  end: string;
  basis?: Basis;
  count?: number;
}

const SHOPS = 10;

/** A category month by month, and its shops in the month shown. */
@customElement("fibbers-finance-category")
export class FibbersFinanceCategory extends DialogBody<CategoryDialogConfig> {
  private _table = new BridgeQuery(this, () =>
    this.config
      ? [
          "spending_table",
          spendingRequest(this.config.basis, this.config.count),
        ]
      : null,
  );

  private _shops = new BridgeQuery(this, () =>
    this.config
      ? [
          "bank_query",
          {
            range: { start: this.config.start, end: this.config.end },
            categories: [this.config.category],
            group_by: ["shop"],
            limit: SHOPS,
          },
        ]
      : null,
  );

  /** None: the dialog follows its queries. */
  protected watched(): string[] {
    return [];
  }

  /** The shops of the month shown, then the category's months. */
  protected content(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const hl = this.hass;
      const basis = this.config.basis ?? "month";
      const columns = readMonths(table);
      const months = categoryMonths(table, this.config.category)
        .map((c, i) => ({ ...c, column: columns[i] }))
        .reverse();
      if (!months.length) return this.empty(t(hl, "money.category.unknown"));
      return html`<section class="grid gap-1">
          <h3 class="m-0 text-[15px] font-semibold text-ink">
            ${t(hl, "money.category.shops")}
          </h3>
          ${this._shopList()}
        </section>
        <section class="grid gap-1">
          <h3 class="m-0 text-[15px] font-semibold text-ink">
            ${t(hl, "money.category.months", {
              usual: euros(hl, months[0].average),
            })}
          </h3>
          <div>
            ${this.paged(months, (c) =>
              listRow(
                columnName(hl, basis, c.column),
                euros(hl, c.value),
                usualTone(c.flag),
                usualWord(hl, c.flag),
              ),
            )}
          </div>
        </section>`;
    });
  }

  private _shopList(): TemplateResult {
    const hl = this.hass;
    const q = this._shops;
    const note = (text: string): TemplateResult =>
      html`<p class="m-0 py-2 text-[14px] text-ink2">${text}</p>`;
    if (q.value) {
      if (!q.value.rows.length) return note(t(hl, "money.category.no_shops"));
      return html`<div>
        ${q.value.rows.map((r) =>
          listRow(
            r.key.shop ?? "",
            euros(hl, r.total),
            "plain",
            t(hl, "money.category.payments", { count: r.count }),
          ),
        )}
      </div>`;
    }
    if (q.error && isUnauthorized(q.error))
      return note(t(hl, "money.state.admin_only"));
    if (q.error) return note(q.error.message);
    return note(t(hl, "money.state.loading"));
  }
}
