/* ================================================================== *
 * fibbers-month-summary — the month the Past page shows: what came in and
 * how it was divided over spent, saved and left. The arrows move the whole
 * page; each figure opens what it is made of.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { SpendingTableResult } from "./bank-api";
import { openFinanceDialog } from "./finance/dialog-body";
import { figures, shareBar, type Figure } from "./finance/figures";
import { euros, exactEuros } from "./finance/format";
import { iconButton, TONE } from "./finance/parts";
import {
  comparedMonth,
  PastCard,
  type PastCardConfig,
  type PastView,
} from "./finance/past-card";
import { savingsDialog } from "./finance/savings";
import { elsewhere, hasShares, type SpendingMonth } from "./finance/spending";

const FILL = {
  spent: TONE.plain.fill,
  saved: TONE.savings.fill,
  left: TONE.good.fill,
  elsewhere: "bg-track",
};

/** One month of the Past page: a bar and four figures. */
@customElement("fibbers-month-summary")
export class FibbersMonthSummary extends PastCard {
  protected readonly grid = { rows: 3 };

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-month-summary" };
  }

  /** The month between its arrows, the bar and the figures. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    const shares = hasShares(m);
    return html`<div class="flex items-center justify-between gap-2.5">
        <h2
          class="m-0 min-w-0 flex-1 text-[20px] font-bold leading-tight text-ink"
        >
          ${this.monthName(m)}
        </h2>
        <div class="flex gap-2">
          ${iconButton(
            "back",
            t(hl, "money.summary.previous"),
            this._show(months[index - 1]),
          )}
          ${iconButton(
            "open",
            t(hl, "money.summary.next"),
            this._show(months[index + 1]),
          )}
        </div>
      </div>
      ${
        shares
          ? shareBar([
              { value: m.spent, fill: FILL.spent },
              { value: m.saved, fill: FILL.saved },
              { value: m.left ?? 0, fill: FILL.left },
              { value: elsewhere(m), fill: FILL.elsewhere },
            ])
          : ""
      }
      ${figures(this._figures(m, table, shares))}`;
  }

  private _show(m: SpendingMonth | undefined): (() => void) | null {
    return m ? () => this.month.select(m.key) : null;
  }

  // The dots are the legend of the bar, so they come and go with it.
  private _figures(
    m: SpendingMonth,
    table: SpendingTableResult,
    dots: boolean,
  ): Figure[] {
    const hl = this.hass;
    const { cameIn, left } = m;
    const items: Figure[] = [
      {
        label: t(hl, "money.summary.spent"),
        value: euros(hl, m.spent),
        dot: dots ? FILL.spent : undefined,
        onTap: () => this._openSpent(m, table.total.average),
      },
      {
        label: t(hl, "money.summary.saved"),
        value: euros(hl, m.saved),
        dot: dots ? FILL.saved : undefined,
        onTap: () => openFinanceDialog(this, "savings", savingsDialog(hl)),
      },
    ];
    // An older bridge doesn't say what came in, nor what was left.
    if (cameIn != null)
      items.unshift({
        label: t(hl, "money.summary.came_in"),
        value: euros(hl, cameIn),
        onTap: () => this._openIncome(m, cameIn, table.income?.average ?? 0),
      });
    if (left != null)
      items.push({
        label: t(hl, "money.summary.left"),
        value: euros(hl, left),
        tone: left < 0 ? TONE.over.text : undefined,
        dot: dots ? FILL.left : undefined,
        // An older bridge doesn't say what adds up to it.
        onTap: m.leftSum ? () => this._openLeft(m, left) : undefined,
      });
    return items;
  }

  private _openIncome(m: SpendingMonth, value: number, usual: number): void {
    const hl = this.hass;
    openFinanceDialog(this, "income", {
      title: t(hl, "money.came_in.title", { amount: exactEuros(hl, value) }),
      subtitle: comparedMonth(hl, this.monthName(m), {
        value,
        usual,
        flag: m.cameInFlag,
      }),
      params: this.monthParams(m),
    });
  }

  private _openLeft(m: SpendingMonth, value: number): void {
    const hl = this.hass;
    openFinanceDialog(this, "left", {
      title: `${t(hl, "money.summary.left")}: ${exactEuros(hl, value)}`,
      subtitle: this.monthName(m),
      params: this.monthParams(m),
    });
  }

  private _openSpent(m: SpendingMonth, usual: number): void {
    const hl = this.hass;
    openFinanceDialog(this, "payments", {
      title: `${t(hl, "money.summary.spent")}: ${exactEuros(hl, m.spent)}`,
      subtitle: comparedMonth(hl, this.monthName(m), {
        value: m.spent,
        usual,
        flag: m.spentFlag,
      }),
      params: { start: m.start, end: m.end, kind: "expense" },
    });
  }
}
