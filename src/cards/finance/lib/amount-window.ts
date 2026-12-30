/* The base of a window with an amount for savings: the picker, what the bridge says the amount means,
 * and Cancel and Save. */
import { html, nothing, type TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { button } from "@/foundation/button";
import { t } from "@shared/i18n";

import { errorText, type PreviewRequest } from "../bank-api";
import { AmountPicker } from "./amount-picker";
import { DialogBody, type DialogBodyConfig } from "./dialog-body";
import { Preview, TYPING_MS, type Answer } from "./preview";

export abstract class AmountWindow<
  A extends Answer,
  C extends DialogBodyConfig = DialogBodyConfig,
> extends DialogBody<C> {
  @state() private _busy = false;

  @state() private _problem = "";

  private _asked?: number;

  // Not `preview`: Home Assistant sets that on every card.
  protected readonly bridge = new Preview<A>(this);

  protected readonly picker = new AmountPicker(this, () => this.now());

  /** The amount that counts now; undefined when there is none to choose. */
  protected abstract now(): number | undefined;

  /** Why there is no amount to choose. */
  protected none(): string {
    return t(this.hass, "money.goal.no_goal");
  }

  protected abstract request(amount: number): PreviewRequest;

  /** What the amount means. */
  protected abstract meaning(answer: A): TemplateResult;

  /** The field, with what the last answer says. */
  protected abstract field(answer: A): TemplateResult;

  protected abstract store(amount: number): Promise<unknown>;

  /** Ask what the amount means whenever it changed. */
  protected willUpdate(): void {
    const { amount } = this.picker;
    if (!this.config || amount == null || amount === this._asked) return;
    this.bridge.ask(this.request(amount), this._asked == null ? 0 : TYPING_MS);
    this._asked = amount;
  }

  protected content(): TemplateResult {
    return this.withSensor(() => {
      const { amount } = this.picker;
      if (amount == null) return this.empty(this.none());
      const { value, error } = this.bridge;
      if (!value && !error) return this.loading();
      return html`${value ? this.field(value) : nothing}
      ${
        error
          ? this.error(error.message, () =>
              this.bridge.ask(this.request(amount), 0),
            )
          : nothing
      }
      ${value && !error ? this.meaning(value) : nothing}`;
    });
  }

  protected footer(): TemplateResult | null {
    const hl = this.hass;
    const { amount, unreadable } = this.picker;
    if (amount == null || !this.bridge.value) return null;
    return html`${
        this._problem
          ? html`<p class="m-0 text-small text-orange" role="alert">
              ${this._problem}
            </p>`
          : nothing
      }
      <div class="grid grid-cols-2 gap-2">
        ${button(t(hl, "money.change.cancel"), () => this.done(), { tall: true })}
        ${button(
          t(hl, this._busy ? "money.change.saving" : "money.change.save"),
          () => this._save(amount),
          { tall: true, primary: true, disabled: this._busy || unreadable },
        )}
      </div>`;
  }

  private async _save(amount: number): Promise<void> {
    this._busy = true;
    this._problem = "";
    try {
      await this.store(amount);
      this.done();
    } catch (e) {
      this._problem = t(this.hass, "money.save.failed", {
        message: errorText(e),
      });
    } finally {
      this._busy = false;
    }
  }
}
