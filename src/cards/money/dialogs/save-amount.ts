/* ================================================================== *
 * fibbers-finance-save-amount — choose how much still goes to savings this
 * pay period. The bridge says what an amount means: what is saved then,
 * what is left per day, what each later payday needs, and whether the
 * bills are still covered. An amount that is too much can be saved too.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";

import { canPreview, errorText, type PreviewResult } from "../bank-api";
import { readDayBudget, type Saving } from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import { date, exactEuros, fullDate } from "../finance/format";
import { amountText, moneyField, parseMoney } from "../finance/money-field";
import {
  actionButton,
  chips,
  notice,
  primaryButton,
  row,
  rowSection,
  sectionTitle,
  TONE,
  type Chip,
} from "../finance/parts";
import { Preview, TYPING_MS } from "../finance/preview";
import { invalidate } from "../finance/store";

type Choice = "plan" | "most";

/** Choosing how much to save this period. */
@customElement("fibbers-finance-save-amount")
export class FibbersFinanceSaveAmount extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** The amount the reader chose; unset is the one that counts now. */
  @state() private _chosen?: number;

  /** What is in the field while the reader types. */
  @state() private _typed: string | null = null;

  @state() private _busy = false;

  @state() private _problem = "";

  private _preview = new Preview(this);

  private _asked?: number;

  private get _saving(): Saving | null {
    const attrs = this.hass?.states[this.entityId()]?.attributes;
    return (attrs && readDayBudget(attrs)?.saving) ?? null;
  }

  private get _amount(): number | undefined {
    return this._chosen ?? this._saving?.amount;
  }

  /** Ask what the amount means whenever it changed. */
  protected willUpdate(): void {
    const amount = this._amount;
    if (!this.config || amount == null || amount === this._asked) return;
    if (!canPreview(this.hass)) return;
    this._preview.ask({ save: amount }, this._asked == null ? 0 : TYPING_MS);
    this._asked = amount;
  }

  private _choose(amount: number): void {
    this._typed = null;
    this._chosen = amount;
  }

  private _type(text: string): void {
    this._typed = text;
    this._chosen = parseMoney(this.hass, text) ?? this._chosen;
  }

  /** The amount, then what it means. */
  protected content(): TemplateResult {
    return this.withSensor(() => {
      const hl = this.hass;
      const saving = this._saving;
      const amount = this._amount;
      if (!canPreview(hl)) return this.empty(t(hl, "money.state.no_bridge"));
      if (!saving || amount == null)
        return this.empty(t(hl, "money.goal.no_goal"));
      const { value, error } = this._preview;
      if (!value && !error) return this.loading();
      return html`${value ? this._field(amount, saving, value) : nothing}
      ${
        error
          ? this.error(error.message, () =>
              this._preview.ask({ save: amount }, 0),
            )
          : nothing
      }
      ${value && !error ? this._meaning(value) : nothing}`;
    });
  }

  private _field(
    amount: number,
    { calculated }: Saving,
    { after, most }: PreviewResult,
  ): TemplateResult {
    const hl = this.hass;
    const label = t(hl, "money.save.type");
    const tone = after.shortfall > 0 ? TONE.over : TONE.savings;
    // Rounded down: a cent more would be short for the bills.
    const top = Math.max(0, Math.floor(most ?? 0));
    const choices: (Chip<Choice> & { amount: number })[] = [
      {
        value: "plan",
        label: t(hl, "money.save.plan", { amount: amountText(hl, calculated) }),
        amount: calculated,
      },
      {
        value: "most",
        label: t(hl, "money.save.most", { amount: amountText(hl, top) }),
        amount: top,
      },
    ];
    const choice = choices.find((c) => c.amount === amount);
    return html`<section class="grid grid-cols-1 gap-3">
      ${sectionTitle(t(hl, "money.save.question"))}
      ${moneyField({
        text: this._typed ?? amountText(hl, amount),
        label,
        less: t(hl, "money.save.less"),
        more: t(hl, "money.save.more"),
        cls: `h-12 border-0 bg-transparent ${tone.text}`,
        onText: (text) => this._type(text),
        onStep: (by) => this._choose(Math.max(0, amount + by)),
        onBlur: () => {
          this._typed = null;
        },
      })}
      <input
        type="range"
        aria-label=${label}
        aria-valuetext=${amountText(hl, amount)}
        class="h-11 w-full [accent-color:var(--color-blue)]"
        min="0"
        max=${top}
        .value=${String(amount)}
        @input=${(e: Event) =>
          this._choose(Number((e.target as HTMLInputElement).value))}
      />
      ${chips<Choice>(
        choices,
        choice?.value ?? null,
        (picked) =>
          this._choose(choices.find((c) => c.value === picked)!.amount),
        t(hl, "money.save.question"),
      )}
    </section>`;
  }

  private _meaning({
    before,
    after,
    period,
    paydays_left: paydays,
    goal_date: goalDate,
  }: PreviewResult): TemplateResult {
    const hl = this.hass;
    const now = (amount: number): string =>
      t(hl, "money.save.total_sub", { amount: exactEuros(hl, amount) });
    const later =
      after.per_payday != null && paydays && goalDate
        ? row(t(hl, "money.save.later"), exactEuros(hl, after.per_payday), {
            sub: t(hl, "money.save.later_sub", {
              count: paydays,
              date: fullDate(hl, goalDate),
            }),
          })
        : nothing;
    const short = after.shortfall > 0;
    return html`${rowSection(
      t(hl, "money.save.means"),
      "",
      html`${row(
        t(hl, "money.save.total"),
        exactEuros(hl, after.saved + after.to_save),
        { sub: now(before.saved), tone: TONE.savings.text },
      )}
      ${row(t(hl, "money.save.per_day"), exactEuros(hl, after.per_day), {
        sub: now(before.per_day),
        tone: short ? TONE.over.text : TONE.plain.text,
      })}
      ${later}`,
    )}
    ${
      short
        ? notice(
            t(hl, "money.save.short", {
              amount: exactEuros(hl, after.shortfall),
              date: date(hl, period.payday),
            }),
            "over",
            "text-[14px]",
          )
        : notice(`\u2713 ${t(hl, "money.save.ok")}`, "good", "text-[14px]")
    }`;
  }

  /** Cancel and Save, once there is an amount to save. */
  protected footer(): TemplateResult | null {
    const hl = this.hass;
    const saving = this._saving;
    const amount = this._amount;
    if (!saving || amount == null || !this._preview.value) return null;
    const unreadable =
      this._typed != null && parseMoney(hl, this._typed) == null;
    return html`${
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
          () => this._save(amount, saving),
          this._busy || unreadable,
        )}
      </div>`;
  }

  // The calculated amount is no choice: the bridge keeps following the plan.
  private async _save(amount: number, saving: Saving): Promise<void> {
    const hl = this.hass;
    if (!hl) return;
    this._busy = true;
    this._problem = "";
    try {
      if (amount === saving.calculated)
        await hl.callService("button", "press", { entity_id: saving.reset });
      else
        await hl.callService("number", "set_value", {
          entity_id: saving.number,
          value: amount,
        });
      invalidate();
      this.done();
    } catch (e) {
      this._problem = t(hl, "money.save.failed", { message: errorText(e) });
    } finally {
      this._busy = false;
    }
  }
}
