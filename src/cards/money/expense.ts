/* Log a cash or card expense by hand. The card is one button; it opens a sheet with a
 * big keypad, the category chips and Opslaan. Saving runs script.financien_uitgave
 * (packages/finance.yaml), which books the amount on the category's manual helper and
 * later drops it again when the bank import finds the same amount on the same day. A
 * toast confirms with "Vandaag nog € y" and offers Ongedaan. */
import type { TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { line, tile } from "@/foundation/row";
import { updateWindow } from "@/foundation/window";
import { openCards } from "@/foundation/window-cards";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { t } from "@shared/i18n";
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

@registerCard(
  "fibbers-expense",
  "Fibbers Expense",
  "Log an expense by hand: keypad, category, save — with undo.",
)
export class FibbersExpense extends MoneyCard<ExpenseConfig> {
  static getStubConfig(): ExpenseConfig {
    return { type: "custom:fibbers-expense" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected updated(): void {
    if (this.hass) updateWindow(this.hass);
  }

  private _open(): void {
    if (!this.hass || inEditor(this)) return;
    openCards({
      heading: t(this.hass, "finance.add_expense"),
      cards: [{ ...this.config, type: "custom:fibbers-expense-sheet" }],
      hass: this.hass,
    });
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    return tile(
      line({
        name: t(hl, "finance.add_expense"),
        icon: "solar:add-circle-bold-duotone",
        lit: true,
        second: t(hl, "finance.today_left", {
          amount: fmtEuro(hl, m.todayPossible),
        }),
        onOpen: () => this._open(),
      }),
    );
  }
}
