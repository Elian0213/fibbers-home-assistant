/* ================================================================== *
 * fibbers-finance-change-category — give a payment, or a shop, its
 * category. For a payment the bridge's set_category overrides the rules
 * for that one payment, and "Also for every other payment to …" adds a
 * rule; for a shop (from fibbers-questions) the rule is the answer. Both
 * writes are admin only. Saving goes back to the dialog it came from.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { showToast } from "@core/toast";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";

import { errorText, type Category } from "../bank-api";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { icon } from "../finance/icons";
import { categoryName } from "../finance/labels";
import { actionButton, primaryButton } from "../finance/parts";
import { addBankRule, bridgeWrite, BridgeQuery } from "../finance/store";

export interface ChangeCategoryConfig extends DialogBodyConfig {
  /** The shop: the rule's keyword. */
  shop: string;
  /** The payment, when one payment is changed. */
  transaction_id?: string;
  /** Its category now. */
  category?: string | null;
}

/** Pick a category for a payment or a shop. */
@customElement("fibbers-finance-change-category")
export class FibbersFinanceChangeCategory extends DialogBody<ChangeCategoryConfig> {
  // Cancel already leads back.
  protected readonly backButton = false;

  @state() private _picked = "";

  /** For the shop's other payments too, not just this one. */
  @state() private _everywhere = true;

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

  private get _category(): string {
    return this._picked || this.config.category || "";
  }

  private async _save(): Promise<void> {
    const hl = this.hass;
    const c = this.config;
    if (!hl || !this._category || this._busy) return;
    this._busy = true;
    this._problem = "";
    try {
      if (c.transaction_id && this._category !== c.category)
        await bridgeWrite(hl, "set_category", {
          transaction_id: c.transaction_id,
          category: this._category,
        });
      if (!c.transaction_id || this._everywhere)
        await addBankRule(hl, this._category, c.shop);
      showToast({ message: t(hl, "money.change.saved"), hass: hl });
      this.done();
    } catch (e) {
      this._problem = errorText(e);
    } finally {
      this._busy = false;
    }
  }

  /** The categories to pick from. */
  protected content(): TemplateResult {
    const hl = this.hass;
    if (!hl?.user?.is_admin) return this.empty(t(hl, "money.state.admin_only"));
    return this.withQuery(
      this._categories,
      ({ categories }) =>
        html`<fieldset class="m-0 grid grid-cols-2 gap-2 border-0 p-0">
          <legend class="mb-2.5 p-0 text-[15px] font-semibold text-ink">
            ${t(hl, "money.change.legend")}
          </legend>
          ${categories.map((c) => this._option(c))}
        </fieldset>`,
    );
  }

  private _option({ key, label }: Category): TemplateResult {
    const checked = key === this._category;
    return html`<label
      class="${cx(
        "flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[12px] border px-3 text-[15px] leading-tight text-ink",
        // The input itself is out of sight, so its focus shows here.
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        checked
          ? "border-accent bg-accentbg font-semibold"
          : "border-line bg-card2",
      )}"
      ><input
        type="radio"
        name="category"
        class="sr-only"
        .checked=${checked}
        @change=${() => {
          this._picked = key;
        }}
      /><span class="min-w-0 flex-1 break-words"
        >${categoryName(this.hass, label)}</span
      >
      ${checked ? icon("check") : nothing}</label
    >`;
  }

  /** What the category is for, then Cancel and Save. */
  protected footer(): TemplateResult | null {
    if (!this._categories.value || !this.hass?.user?.is_admin) return null;
    const hl = this.hass;
    const { shop, transaction_id: payment, category } = this.config;
    // The same category is only news to the shop's other payments.
    const changes =
      !!this._category && (this._category !== category || this._everywhere);
    return html`${
        payment
          ? html`<label
              class="flex min-h-[var(--fib-hit)] cursor-pointer items-center gap-3 text-[14px] leading-snug text-ink"
              ><input
                type="checkbox"
                class="size-5 flex-none [accent-color:var(--color-accent)]"
                .checked=${this._everywhere}
                @change=${(e: Event) => {
                  this._everywhere = (e.target as HTMLInputElement).checked;
                }}
              /><span class="min-w-0 break-words"
                >${t(hl, "money.change.everywhere", { shop })}</span
              ></label
            >`
          : html`<p class="m-0 text-[14px] leading-normal text-ink2">
              ${t(hl, "money.change.rule", { shop })}
            </p>`
      }
      ${
        this._problem
          ? html`<p class="m-0 text-[14px] text-red" role="alert">
              ${this._problem}
            </p>`
          : nothing
      }
      <div class="flex gap-2.5">
        ${actionButton(
          t(hl, "money.change.cancel"),
          () => this.done(),
          "flex-1",
        )}
        ${primaryButton(
          t(hl, this._busy ? "money.change.saving" : "money.change.save"),
          () => this._save(),
          !changes || this._busy,
        )}
      </div>`;
  }
}
