/* One category of the Past page: the shops it went to in the month shown, and what it
 * took in the last months. The months come from the spending table every Past card
 * shares; the shops from `bank_query`, which only an admin may ask, as with the
 * payments. */
import { html, type TemplateResult } from "lit";

import { registerElement } from "@core/register";
import { t } from "@shared/i18n";
import { bar } from "@/foundation/bars";

import { readDayBudget } from "../lib/day-budget";
import {
  DialogBody,
  openFinanceDialog,
  type DialogBodyConfig,
} from "../lib/dialog-body";
import { pastBars } from "../lib/figures";
import { signedEuros } from "../lib/format";
import {
  actionButton,
  lead,
  row,
  rowSection,
  sectionNote,
  sectionState,
} from "../lib/parts";
import { lastSix } from "../lib/past-card";
import { againstUsual, type Against } from "../lib/pay-periods";
import { DAY_BUDGET, sixPeriods, unpaidRent } from "../lib/period-names";
import { categorySays } from "../lib/sentences";
import {
  categoryMonths,
  readMonths,
  spendingRequest,
  type Basis,
  type CategoryMonth,
  type SpendingMonth,
} from "../lib/spending";
import { BridgeQuery } from "../lib/store";

interface CategoryDialogConfig extends DialogBodyConfig {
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

const isOver = (against: Against | null): boolean =>
  against?.is === "over" || against?.is === "more";

@registerElement("fibbers-finance-category")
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

  protected watched(): string[] {
    return [DAY_BUDGET];
  }

  protected content(): TemplateResult {
    return this.withQuery(this._table, (table) => {
      const hl = this.hass;
      const { basis = "month", category, start } = this.config;
      const values = categoryMonths(table, category);
      if (!values.length) return this.empty(t(hl, "money.category.unknown"));
      const months = readMonths(table);
      const i = months.findIndex((m) => m.start === start);
      const against = i < 0 ? null : this._against(values[i], months[i]);
      const ofPeriod = this.config.period != null;
      const count = this._count();
      return html`${
        i < 0
          ? ""
          : lead(
              categorySays(
                hl,
                values[i].value,
                against,
                months[i].partial ? { days: this._daysLeft() } : undefined,
              ),
            )
      }
      ${rowSection(
        t(hl, "money.category.shops"),
        count ? t(hl, "money.category.payments", { count }) : "",
        this._shopRows(),
      )}
      ${pastBars(
        hl,
        t(hl, `money.strip.last_six${ofPeriod ? "_period" : ""}`),
        ofPeriod
          ? sixPeriods(hl, months, start, (n) => ({
              value: values[n].value,
              over: isOver(this._against(values[n], months[n])),
            }))
          : lastSix(hl, basis, months, start, (n) => ({
              value: values[n].value,
              over: values[n].flag === "above",
            })),
        {
          line: values[0].average || null,
          fill: "ink",
          above: t(hl, "money.strip.above"),
        },
      )}`;
    });
  }

  // What the rent still asks is due, not less than usual.
  private _against(
    value: CategoryMonth,
    { partial }: SpendingMonth,
  ): Against | null {
    const due =
      partial && !value.value
        ? unpaidRent(this.hass).find((c) => c.category === value.key)
        : undefined;
    return due
      ? { is: "due", amount: due.amount, date: due.date }
      : againstUsual({ ...value, partial });
  }

  private _daysLeft(): number {
    // A month ends on another day than the pay period.
    if (this.config.period == null) return 0;
    const attrs = this.hass?.states[DAY_BUDGET]?.attributes;
    return (attrs && readDayBudget(attrs)?.flow?.days) || 0;
  }

  private _count(): number {
    return (this._shops.value?.rows ?? []).reduce((n, r) => n + r.count, 0);
  }

  /** The payments themselves, for who may see them. */
  protected footer(): TemplateResult | null {
    if (!this._shops.value?.rows.length) return null;
    const { category, start, end, title, subtitle } = this.config;
    return actionButton(
      t(this.hass, "money.category.all", { count: this._count() }),
      () =>
        openFinanceDialog(this, "payments", {
          title: title ?? t(this.hass, "money.categories.payments"),
          subtitle,
          params: { category, start, end },
        }),
      "min-h-12! w-full",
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
    const most = Math.max(1, ...value.rows.map((r) => r.total));
    return value.rows.map((r) =>
      row(r.key.shop ?? "", signedEuros(hl, -r.total, true), {
        sub: t(hl, "money.category.payments", { count: r.count }),
        below: html`<span class="mt-2 block">${bar(r.total / most)}</span>`,
      }),
    );
  }
}
