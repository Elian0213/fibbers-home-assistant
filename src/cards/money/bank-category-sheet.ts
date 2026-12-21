/* ================================================================== *
 * fibbers-bank-category-sheet — opened from a breakdown row still in "overig":
 * pick a category for the payee and the bridge learns the rule (`bank_add_rule`
 * with the payee's name, lower-cased, as keyword). Then a toast, and the bank
 * cards on the page refetch.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { closeModal } from "@core/body-sheet";
import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import { addBankRule } from "./finance/store";
import { BankCard, type BankCardConfig } from "./bank-card";
import { FIXED_CATEGORIES, FLEX_CATEGORIES } from "./model";
import { catName } from "./money-card";

/** Every category a payee can be given ("overig" is where it comes from). */
const RULE_CATEGORIES = [
  ...FLEX_CATEGORIES.filter((c) => c !== "overig"),
  ...FIXED_CATEGORIES,
];

interface CategorySheetConfig extends BankCardConfig {
  shop: string;
  categories_offered?: string[];
}

/** The category picker behind a breakdown row's "Categorie" button. */
@customElement("fibbers-bank-category-sheet")
export class FibbersBankCategorySheet extends BankCard<CategorySheetConfig> {
  @state() private _cat = "";

  @state() private _busy = false;

  @state() private _error = "";

  private async _save(): Promise<void> {
    const hl = this.hass;
    const { shop } = this.config;
    if (!hl || !this._cat || this._busy) return;
    this._busy = true;
    this._error = "";
    try {
      await addBankRule(hl, this._cat, shop.toLowerCase());
      closeModal();
      showToast({
        hass: hl,
        message: t(hl, "finance.breakdown.rule_saved", {
          shop,
          category: catName(hl, this._cat),
        }),
      });
    } catch (e) {
      this._error = e instanceof Error ? e.message : String(e);
    } finally {
      this._busy = false;
    }
  }

  private _option(c: string): TemplateResult {
    const on = c === this._cat;
    return html`<label
      class="${cx(
        "flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2 text-[14px] text-ink",
        on ? "bg-accentbg" : pressable(),
      )}"
    >
      <input
        type="radio"
        name="category"
        class="h-5 w-5 flex-none [accent-color:var(--color-accent)]"
        .checked=${on}
        @change=${() => {
          this._cat = c;
        }}
      />
      <span class="flex-1">${catName(this.hass, c)}</span>
    </label>`;
  }

  /** The category radios, the rule it makes and Opslaan. */
  protected content(): TemplateResult {
    const hl = this.hass;
    const { shop } = this.config;
    const cats = this.config.categories_offered || RULE_CATEGORIES;
    return html`
      <fieldset class="grid gap-0.5">
        <legend class="mb-2 text-[13px] text-ink2">
          ${t(hl, "finance.breakdown.rule_legend", { shop })}
        </legend>
        ${cats.map((c) => this._option(c))}
      </fieldset>
      <p class="text-[12px] text-muted">
        ${t(hl, "finance.breakdown.rule_hint", { keyword: shop.toLowerCase() })}
      </p>
      ${
        this._error
          ? html`<p class="text-[13px] text-red" role="alert">
              ${this._error}
            </p>`
          : nothing
      }
      <button
        type="button"
        class="h-12 rounded-[14px] bg-accent text-[15px] font-semibold text-bg disabled:opacity-40"
        ?disabled=${!this._cat || this._busy}
        @click=${() => this._save()}
      >
        ${t(hl, "finance.save")}
      </button>
    `;
  }
}
