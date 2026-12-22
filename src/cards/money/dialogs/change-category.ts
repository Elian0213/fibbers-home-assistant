/* ================================================================== *
 * fibbers-finance-change-category — give a payment, or a shop, its
 * category. For a payment the bridge's set_category overrides the rules
 * for that one payment, and "Use this for every payment at …" also adds a
 * rule; for a shop (from fibbers-questions) the rule is the answer. Both
 * writes are admin only. Saving goes back to the dialog it came from.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";

import { errorText } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { date, signedEuros } from "../finance/format";
import { actionButton } from "../finance/parts";
import { addBankRule, bridgeWrite, BridgeQuery } from "../finance/store";

export interface ChangeCategoryConfig extends DialogBodyConfig {
  /** The shop: the rule's keyword, and the heading for a shop. */
  shop: string;
  /** The payment, when one payment is changed. */
  transaction_id?: string;
  date?: string;
  account?: string;
  amount?: number;
  /** Its category now. */
  category?: string | null;
}

/** Pick a category for a payment or a shop. */
@customElement("fibbers-finance-change-category")
export class FibbersFinanceChangeCategory extends DialogBody<ChangeCategoryConfig> {
  // Cancel already leads back.
  protected readonly backButton = false;

  @state() private _picked = "";

  @state() private _everywhere = false;

  @state() private _busy = false;

  @state() private _problem = "";

  private _categories = new BridgeQuery(this, () =>
    this.config ? ["categories", {}] : null,
  );

  /** A shop is needed: it names the rule. */
  protected configProblem(config: ChangeCategoryConfig): string | null {
    return typeof config.shop === "string" && config.shop
      ? null
      : "`shop` is required";
  }

  /** None: the dialog follows its query. */
  protected watched(): string[] {
    return [];
  }

  private async _save(): Promise<void> {
    const hl = this.hass;
    const c = this.config;
    if (!hl || !this._picked || this._busy) return;
    this._busy = true;
    this._problem = "";
    try {
      if (c.transaction_id)
        await bridgeWrite(hl, "set_category", {
          transaction_id: c.transaction_id,
          category: this._picked,
        });
      if (!c.transaction_id || this._everywhere)
        await addBankRule(hl, this._picked, c.shop);
      showToast({ message: t(hl, "money.change.saved"), hass: hl });
      this.done();
    } catch (e) {
      this._problem = errorText(e);
    } finally {
      this._busy = false;
    }
  }

  /** The payment or shop, the categories, and Save. */
  protected content(): TemplateResult {
    const hl = this.hass;
    if (!hl?.user?.is_admin) return this.empty(t(hl, "money.state.admin_only"));
    return this.withQuery(this._categories, ({ categories }) => {
      const c = this.config;
      const picked = this._picked || c.category || "";
      return html`${this._subject()}
        <fieldset class="m-0 grid gap-1.5 border-0 p-0 @[420px]:grid-cols-2">
          <legend class="sr-only">${t(hl, "money.change.legend")}</legend>
          ${categories.map(
            (cat) =>
              html`<label
                class="${cx(
                  "flex min-h-[var(--fib-hit)] cursor-pointer items-center gap-3 rounded-[12px] border px-3.5 text-[15px] text-ink",
                  cat.key === picked
                    ? "border-accent bg-accentbg"
                    : "border-line bg-card2",
                )}"
              >
                <input
                  type="radio"
                  name="category"
                  class="size-5 flex-none [accent-color:var(--color-accent)]"
                  .checked=${cat.key === picked}
                  @change=${() => {
                    this._picked = cat.key;
                  }}
                />
                ${cat.label}
              </label>`,
          )}
        </fieldset>
        ${
          c.transaction_id
            ? html`<label
                class="flex min-h-[var(--fib-hit)] cursor-pointer items-center gap-3 text-[15px] text-ink"
              >
                <input
                  type="checkbox"
                  class="size-5 flex-none [accent-color:var(--color-accent)]"
                  .checked=${this._everywhere}
                  @change=${(e: Event) => {
                    this._everywhere = (e.target as HTMLInputElement).checked;
                  }}
                />
                ${t(hl, "money.change.everywhere", { shop: c.shop })}
              </label>`
            : html`<p class="m-0 text-[14px] text-ink2">
                ${t(hl, "money.change.rule", { shop: c.shop })}
              </p>`
        }
        ${
          this._problem
            ? html`<p class="m-0 text-[14px] text-red" role="alert">
                ${this._problem}
              </p>`
            : nothing
        }
        <div class="flex justify-end gap-2.5">
          ${actionButton(t(hl, "money.change.cancel"), () => this.done())}
          <button
            type="button"
            class="min-h-[var(--fib-hit)] rounded-[12px] bg-accent px-[18px] text-[14px] font-semibold text-bg disabled:opacity-50"
            ?disabled=${
              !this._picked || this._picked === c.category || this._busy
            }
            @click=${() => this._save()}
          >
            ${this._busy ? t(hl, "money.change.saving") : t(hl, "money.change.save")}
          </button>
        </div>`;
    });
  }

  // What is being changed: the payment's line, or the shop.
  private _subject(): TemplateResult {
    const hl = this.hass;
    const c = this.config;
    const line = [c.date && date(hl, c.date), c.account]
      .filter(Boolean)
      .join(" · ");
    return html`<div
      class="flex items-center gap-3 rounded-[12px] bg-card2 px-3.5 py-3"
    >
      <span class="min-w-0 flex-1">
        <span class="block truncate text-[15px] font-semibold text-ink"
          >${c.shop}</span
        >
        ${
          line
            ? html`<span class="block text-[13px] text-ink2">${line}</span>`
            : nothing
        }
      </span>
      ${
        typeof c.amount === "number"
          ? html`<span class="text-[15px] font-semibold tabular-nums text-ink"
              >${signedEuros(hl, c.amount, true)}</span
            >`
          : nothing
      }
    </div>`;
  }
}
