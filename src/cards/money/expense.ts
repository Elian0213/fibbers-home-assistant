/* ================================================================== *
 * fibbers-expense — log a cash or card expense by hand. The card is one button;
 * it opens a sheet with a big keypad, the category chips and Opslaan. Saving
 * runs script.financien_uitgave (packages/finance.yaml), which books the amount
 * on the category's manual helper and later drops it again when the bank import
 * finds the same amount on the same day. A toast confirms with "Vandaag nog € y"
 * and offers Ongedaan.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { openModal } from "@core/body-sheet";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  FINANCE_SCHEMA,
  fmtEuro,
  type FinanceConfig,
  type FinanceModel,
} from "./model";
import { MoneyCard } from "./money-card";
import "./expense-sheet";

export interface ExpenseConfig extends FinanceConfig {
  /** The script that books an expense; gets `bedrag` and `categorie`. */
  script?: string;
}

const SCHEMA = [
  { name: "script", selector: { entity: { domain: "script" } } },
  ...FINANCE_SCHEMA,
];

/** A button that opens the keypad sheet to log an expense by hand. */
@customElement("fibbers-expense")
export class FibbersExpense extends MoneyCard<ExpenseConfig> {
  static getStubConfig(): ExpenseConfig {
    return { type: "custom:fibbers-expense" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  private _open(): void {
    if (!this.hass || inEditor(this)) return;
    openModal({
      title: t(this.hass, "finance.add_expense"),
      icon: "solar:wallet-money-bold-duotone",
      cards: [{ ...this.config, type: "custom:fibbers-expense-sheet" }],
      hass: this.hass,
      wide: false,
    });
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    return html`<button
      type="button"
      class="${cx(
        "flex min-h-11 w-full items-center gap-3 rounded-[12px] text-left",
        pressable({ hover: "none" }),
      )}"
      @click=${() => this._open()}
    >
      <span
        class="flex h-11 w-11 flex-none items-center justify-center rounded-[12px] bg-accent text-bg"
      >
        <fib-icon
          class="h-6 w-6 [--mdc-icon-size:24px]"
          icon="solar:add-circle-bold-duotone"
        ></fib-icon>
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-[14px] font-semibold text-ink"
          >${t(hl, "finance.add_expense")}</span
        >
        <span class="block text-[12px] text-ink2"
          >${t(hl, "finance.today_left", {
            amount: fmtEuro(hl, m.todayPossible),
          })}</span
        >
      </span>
    </button>`;
  }
}
