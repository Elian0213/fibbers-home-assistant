/* The keypad sheet behind fibbers-expense: amount, category chips and Opslaan, then a
 * toast with "Vandaag nog € y" and Ongedaan. */
import { html, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { registerElement } from "@core/register";
import { chip } from "@/foundation/chip";
import { type } from "@/foundation/type";
import { closeWindow } from "@/foundation/window";
import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import "@shared/icon";

import type { ExpenseConfig } from "./expense";
import { parseAmount, typeKey } from "./keypad";
import { FLEX_CATEGORIES, fmtEuro, type FinanceModel } from "./model";
import { MoneyCard, catName } from "./money-card";

// Book (or, with a negative amount, take back) an expense through the script.
const book = (
  card: { hass?: MoneyCard["hass"] },
  script: string,
  amount: number,
  category: string,
): Promise<unknown> =>
  Promise.resolve(
    card.hass?.callService("script", "turn_on", {
      entity_id: script,
      variables: { bedrag: amount, categorie: category },
    }),
  );

@registerElement("fibbers-expense-sheet")
export class FibbersExpenseSheet extends MoneyCard<ExpenseConfig> {
  @state() private _amount = "";

  @state() private _cat = "boodschappen";

  private _save(m: FinanceModel): void {
    const amount = parseAmount(this._amount);
    if (!amount || !this.hass) return;
    const hl = this.hass;
    const script = this.config.script || "script.financien_uitgave";
    const category = this._cat;
    const left = Math.max(0, m.todayPossible - amount);
    book(this, script, amount, category)
      .then(() => {
        closeWindow();
        showToast({
          hass: hl,
          message: t(hl, "finance.saved_toast", {
            amount: fmtEuro(hl, amount, 2),
            left: fmtEuro(hl, left),
          }),
          action: {
            label: t(hl, "common.undo"),
            run: () => {
              book(this, script, -amount, category).catch(() => {});
            },
          },
        });
      })
      .catch(() => {});
    this._amount = "";
  }

  protected body(m: FinanceModel): TemplateResult {
    const hl = this.hass;
    const cats = this.config.categories || FLEX_CATEGORIES;
    const amount = parseAmount(this._amount);
    const keys = [
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      ",",
      "0",
      "back",
    ];
    return html`<div class="grid grid-cols-1 gap-[14px]">
      <div
        class="py-[8px] text-center text-[40px] font-semibold tabular-nums text-ink"
        aria-live="polite"
      >
        ${fmtEuro(hl, amount, this._amount.includes(",") ? 2 : 0)}
      </div>
      <div
        class="flex flex-wrap gap-[8px]"
        role="group"
        aria-label=${t(hl, "finance.category")}
      >
        ${cats.map((c) =>
          chip({
            label: catName(hl, c),
            on: c === this._cat,
            onTap: () => {
              this._cat = c;
            },
          }),
        )}
      </div>
      <div class="grid grid-cols-3 gap-[8px]">
        ${keys.map(
          (k) =>
            html`<button
              type="button"
              class="${cx(
                "flex h-[56px] items-center justify-center rounded-[14px] bg-card2 text-title font-medium text-ink active:bg-hover",
                pressable({ hover: "bright" }),
              )}"
              aria-label=${k === "back" ? t(hl, "finance.backspace") : k}
              @click=${() => {
                this._amount = typeKey(this._amount, k);
              }}
            >
              ${
                k === "back"
                  ? html`<fib-icon
                      class="h-[24px] w-[24px] [--mdc-icon-size:24px]"
                      icon="solar:backspace-bold-duotone"
                    ></fib-icon>`
                  : k
              }
            </button>`,
        )}
      </div>
      <button
        type="button"
        class="${type.name} min-h-[48px] cursor-pointer rounded-[14px] bg-accent text-bg disabled:cursor-default disabled:opacity-60"
        ?disabled=${!amount}
        @click=${() => this._save(m)}
      >
        ${t(hl, "finance.save")}
      </button>
    </div>`;
  }
}
