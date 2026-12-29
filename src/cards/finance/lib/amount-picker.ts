/* Choose an amount for savings: type it, step, slide, or take one of the two that are ready. */
import { html, type ReactiveControllerHost, type TemplateResult } from "lit";

import { choice, type Option } from "@/foundation/button";
import { SlideBar, slider } from "@/foundation/slider";
import { t } from "@shared/i18n";
import type { HomeAssistant } from "@/types/home-assistant";

import { moneyField } from "./money-field";
import { amountText, parseMoney } from "./money-text";

interface PickerOptions {
  /** The amount without a choice, and the most that can be missed. */
  calculated: number;
  most: number;
  /** What a day keeps. */
  left: string;
  /** More than there is. */
  over: boolean;
}

export class AmountPicker {
  private _chosen?: number;

  /** What is in the field while the reader types. */
  private _typed: string | null = null;

  private _most = 1;

  private _bar: SlideBar;

  /** @param _now — the amount that counts now */
  constructor(
    private _host: ReactiveControllerHost & { hass?: HomeAssistant },
    private _now: () => number | undefined,
  ) {
    this._bar = new SlideBar(_host, {
      current: () => Math.min(this.amount ?? 0, this._most),
      commit: (amount) => this._choose(amount),
      range: () => ({ min: 0, max: this._most, step: 1 }),
      keyStep: 10,
    });
  }

  get amount(): number | undefined {
    return this._chosen ?? this._now();
  }

  /** What is typed isn't an amount. */
  get unreadable(): boolean {
    return (
      this._typed != null && parseMoney(this._host.hass, this._typed) == null
    );
  }

  private _choose(amount: number): void {
    this._typed = null;
    this._chosen = amount;
    this._host.requestUpdate();
  }

  field({ calculated, most, left, over }: PickerOptions): TemplateResult {
    const { hass } = this._host;
    const amount = this.amount ?? 0;
    // Rounded down: a cent more would be too much.
    const top = Math.max(0, Math.floor(most));
    this._most = Math.max(1, top);
    const label = t(hass, "money.save.type");
    const pick = (key: string, value: number): Option => ({
      label: t(hass, `money.save.${key}`, { amount: amountText(hass, value) }),
      on: amount === value,
      onTap: () => this._choose(value),
    });
    return html`<section class="grid grid-cols-1 gap-2">
      ${moneyField({
        text: this._typed ?? amountText(hass, amount),
        label,
        less: t(hass, "money.save.less"),
        more: t(hass, "money.save.more"),
        over,
        onText: (text) => {
          this._typed = text;
          this._chosen = parseMoney(hass, text) ?? this._chosen;
          this._host.requestUpdate();
        },
        onStep: (by) => this._choose(Math.max(0, amount + by)),
        onBlur: () => {
          this._typed = null;
          this._host.requestUpdate();
        },
      })}
      ${slider({ bar: this._bar, label, text: left, tall: true, short: true })}
      ${choice([pick("plan", calculated), pick("most", top)], {
        grid: "grid-cols-2",
        label,
      })}
    </section>`;
  }
}
