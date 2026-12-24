/* ================================================================== *
 * fibbers-finance-category — one category of the Past page: the shops it
 * went to in the month shown, and what it took in the last months. The
 * months come from the spending table every Past card shares; the shops
 * from `bank_query`, which only an admin may ask, as with the payments.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { SpendingTableResult } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { monthBars, periodBars } from "../finance/figures";
import { exactEuros } from "../finance/format";
import {
  actionButton,
  row,
  rowSection,
  sectionNote,
  sectionState,
} from "../finance/parts";
import { lastSix } from "../finance/past-card";
import { againstUsual } from "../finance/pay-periods";
import { sixPeriods } from "../finance/period-names";
import {
  categoryMonths,
  readMonths,
  spendingRequest,
  type Basis,
  type CategoryMonth,
} from "../finance/spending";
import { BridgeQuery } from "../finance/store";

export interface CategoryDialogConfig extends DialogBodyConfig {
  category: string;
  /** The first and last day of the month the Past page shows. */
  start: string;
  end: string;
  basis?: Basis;
  count?: number;
  /** Which pay period of the Past page this is: 0 the running one, -1 the one before. */
  period?: number;
}

const SHOPS = 10;

/** The shops of a category in the month shown, and its last months. */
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

  /** None: the window follows its queries. */
  protected watched(): string[] {
    return [];
  }

  /** The shops of the month shown, then the category's months. */
  protected content(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const hl = this.hass;
      const { basis = "month", category, start } = this.config;
      const values = categoryMonths(table, category);
      if (!values.length) return this.empty(t(hl, "money.category.unknown"));
      return html`${rowSection(
        t(hl, "money.category.shops"),
        "",
        this._shopRows(),
      )}
      ${
        this.config.period == null
          ? monthBars(
              hl,
              values[0].average,
              lastSix(hl, basis, readMonths(table), start, (i) => values[i]),
            )
          : this._periods(table, values)
      }`;
    });
  }

  private _periods(
    table: SpendingTableResult,
    values: CategoryMonth[],
  ): TemplateResult {
    const months = readMonths(table);
    return periodBars(
      this.hass,
      values[0].average || null,
      sixPeriods(this.hass, months, this.config.start, (i) => {
        const against = againstUsual({
          ...values[i],
          partial: months[i].partial,
        });
        return {
          value: values[i].value,
          over: against?.is === "over" || against?.is === "more",
        };
      }),
    );
  }

  /** The payments themselves, for who may see them. */
  protected footer(): TemplateResult | null {
    if (!this._shops.value?.rows.length) return null;
    const { category, start, end, dialog } = this.config;
    return actionButton(
      t(this.hass, "money.category.all"),
      () =>
        this.openOver("payments", {
          title: dialog?.title ?? t(this.hass, "money.categories.payments"),
          subtitle: dialog?.subtitle,
          params: { category, start, end },
        }),
      "w-full",
    );
  }

  private _shopRows(): unknown {
    const hl = this.hass;
    const { value, error } = this._shops;
    if (!value) return sectionState(hl, error);
    if (!value.rows.length)
      return sectionNote(
        t(
          hl,
          `money.category.no_shops${this.config.period == null ? "" : "_period"}`,
        ),
      );
    return value.rows.map((r) =>
      row(r.key.shop ?? "", exactEuros(hl, r.total), {
        sub: t(hl, "money.category.payments", { count: r.count }),
      }),
    );
  }
}
