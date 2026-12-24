/* ================================================================== *
 * fibbers-period — the pay period the Past page shows: its dates, how long
 * ago it was, and what came in, was spent and was saved. The arrows move the
 * whole page; each amount opens what it is made of.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import type { SpendingTableResult } from "./bank-api";
import { openFinanceDialog } from "./finance/dialog-body";
import { euros, exactEuros } from "./finance/format";
import { periodStepper } from "./finance/parts";
import type { PastCardConfig, PastView } from "./finance/past-card";
import { cameIn } from "./finance/pay-periods";
import { PeriodCard } from "./finance/period-card";
import { fullPeriodDates } from "./finance/period-names";
import { savingsDialog } from "./finance/savings";
import type { SpendingMonth } from "./finance/spending";

/** One pay period between its arrows, with three amounts. */
@customElement("fibbers-period")
export class FibbersPayPeriod extends PeriodCard {
  protected readonly grid = { rows: 3 };

  protected readonly surfaceClass = "grid grid-cols-1 content-start gap-4";

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-period" };
  }

  /** The dates between the arrows, then the amounts. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    return html`${periodStepper(hl, {
        dates: this.datesOf(m, months),
        fullDates: fullPeriodDates(hl, this.basis(), m),
        which: this.whichPeriod(months, index),
        earlier: this._show(months[index - 1]),
        later: this._show(months[index + 1]),
      })}
      <ul class="m-0 grid list-none grid-cols-3 p-0">
        ${this._amount(
          t(hl, "money.period.came_in"),
          cameIn(table, index),
          () => this._openCameIn(table, months, index),
        )}
        ${this._amount(t(hl, "money.summary.spent"), m.spent, () =>
          this.openPayments(
            this.amountTitle("money.summary.spent", m.spent),
            m,
            months,
            { kind: "expense" },
          ),
        )}
        ${this._amount(
          t(hl, "money.summary.saved"),
          m.saved,
          () => this._openSaved(m, months, index),
          m.saved < 0 ? "text-red" : "text-blueink",
        )}
      </ul>`;
  }

  private _show(m: SpendingMonth | undefined): (() => void) | null {
    return m ? () => this.month.select(m.key) : null;
  }

  private _amount(
    label: string,
    amount: number,
    onTap: () => void,
    tone = "text-ink",
  ): TemplateResult {
    return html`<li class="min-w-0 border-l border-line first:border-l-0">
      <button
        type="button"
        class="${cx(
          "block w-full border-0 bg-transparent px-0.5 py-1.5 text-center",
          pressable({ hover: "bright" }),
        )}"
        @click=${onTap}
      >
        <span
          class="block text-[12px] leading-5 text-ink2 @[340px]:text-[13px] @[370px]:text-[14px]"
          >${label}</span
        >
        <span
          class="${cx(
            "block whitespace-nowrap text-[17px] font-bold leading-tight tabular-nums @[340px]:text-[19px] @[370px]:text-[22px] @[720px]:text-[32px]",
            tone,
          )}"
          >${euros(this.hass, amount)}</span
        >
      </button>
    </li>`;
  }

  private _openSaved(
    m: SpendingMonth,
    months: SpendingMonth[],
    index: number,
  ): void {
    const { params } = savingsDialog(this.hass);
    openFinanceDialog(this, "savings", {
      title: this.amountTitle("money.summary.saved", m.saved),
      subtitle: this.under(months, index),
      params: { ...params, start: m.start, end: m.end },
    });
  }

  private _openCameIn(
    table: SpendingTableResult,
    months: SpendingMonth[],
    index: number,
  ): void {
    const hl = this.hass;
    openFinanceDialog(this, "income", {
      title: t(hl, "money.came_in.title", {
        amount: exactEuros(hl, cameIn(table, index)),
      }),
      subtitle: this.under(months, index),
      params: this.periodParams(months[index], months),
    });
  }
}
