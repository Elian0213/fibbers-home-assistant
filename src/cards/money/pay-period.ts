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
import { icon, type IconName } from "./finance/icons";
import type { PastCardConfig, PastView } from "./finance/past-card";
import { cameIn, PeriodCard } from "./finance/period-card";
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
    const which = this.whichPeriod(months, index);
    return html`<div class="flex items-center gap-3">
        ${this._arrow("back", "money.period.earlier", months[index - 1])}
        <div class="min-w-0 flex-1 text-center" aria-live="polite">
          <h2
            class="m-0 text-[18px] font-bold leading-tight text-ink @[340px]:text-[20px] @[720px]:text-[24px]"
          >
            ${this.datesOf(m, months)}
          </h2>
          ${which ? html`<p class="m-0 mt-0.5 text-[14px] leading-5 text-ink2">${which}</p>` : ""}
        </div>
        ${this._arrow("open", "money.period.later", months[index + 1])}
      </div>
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
          () => openFinanceDialog(this, "savings", savingsDialog(hl)),
          m.saved < 0 ? "text-red" : "text-blueink",
        )}
      </ul>`;
  }

  // Never `disabled`: that would take the focus away at the last one.
  private _arrow(
    name: IconName,
    label: string,
    to: SpendingMonth | undefined,
  ): TemplateResult {
    return html`<button
      type="button"
      aria-label=${t(this.hass, label)}
      aria-disabled=${to ? "false" : "true"}
      class="${cx(
        "grid size-12 shrink-0 place-items-center rounded-[14px] border border-line",
        to
          ? cx("bg-card2 text-ink", pressable({ hover: "bright" }))
          : "cursor-default bg-transparent text-line",
      )}"
      @click=${() => to && this.month.select(to.key)}
    >
      ${icon(name)}
    </button>`;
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
      params: this.monthParams(months[index]),
    });
  }
}
