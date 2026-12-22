/* ================================================================== *
 * fibbers-finance-spend — "What does it cost?" An amount to fill in, and
 * what buying it today would do until payday: the amount per day before and
 * after, the bills and the savings, and what helps when it is too much. The
 * bridge does the sum; nothing is saved.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx } from "@shared/variants";

import type { PreviewResult } from "../bank-api";
import { budgetTone, daysOfBudget, readDayBudget } from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import { bar } from "../finance/figures";
import { date, day, euros, exactEuros } from "../finance/format";
import { amountText, moneyField, parseMoney } from "../finance/money-field";
import { notice, row, rowSection, sectionTitle, TONE } from "../finance/parts";
import { Preview } from "../finance/preview";

/** What buying something would do. */
@customElement("fibbers-finance-spend")
export class FibbersFinanceSpend extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** What is in the field: as typed, or written out. */
  @state() private _text = "";

  private _preview = new Preview(this);

  /** None: the window follows its own question. */
  protected watched(): string[] {
    return [];
  }

  /** The field is all there is to do here, so typing can start at once. */
  protected firstUpdated(): void {
    this.renderRoot.querySelector("input")?.focus();
  }

  /** The field, then the answer once there is one. */
  protected content(): TemplateResult {
    const { value, error } = this._preview;
    return html`${this._field()}
    ${
      error
        ? this.error(error.message, () => this._ask(0))
        : value && this._answer(value)
    }`;
  }

  // ---- the amount -----------------------------------------------------------

  private get _amount(): number {
    return parseMoney(this.hass, this._text) ?? 0;
  }

  private _field(): TemplateResult {
    const hl = this.hass;
    const question = t(hl, "money.spend.question");
    return html`<section class="grid grid-cols-1 gap-3">
      ${sectionTitle(question)}
      ${moneyField({
        text: this._text,
        label: question,
        less: t(hl, "money.spend.less"),
        more: t(hl, "money.spend.more"),
        cls: "h-14 rounded-[12px] border border-line bg-card2 text-ink",
        onText: (text) => {
          this._text = text;
          this._ask();
        },
        onStep: (by) => {
          this._write(Math.max(0, this._amount + by));
          this._ask();
        },
        onBlur: () => this._write(this._amount),
      })}
    </section>`;
  }

  /** Write the amount out; nothing for no amount. */
  private _write(amount: number): void {
    this._text = amount ? amountText(this.hass, amount) : "";
  }

  private _ask(wait?: number): void {
    const spend = this._amount;
    if (spend) this._preview.ask({ spend }, wait);
    else this._preview.clear();
  }

  // ---- the answer -----------------------------------------------------------

  private _answer(p: PreviewResult): TemplateResult {
    return html`<div class="grid grid-cols-1 gap-2">
        ${this._verdict(p)}${this._inDays(p)}
      </div>
      ${p.after.parts.length ? this._perDay(p) : ""} ${this._rest(p)}
      ${p.after.shortfall > 0 ? this._options(p) : ""}`;
  }

  /** What today can't cover, in days of today's budget. */
  private _inDays({ before }: PreviewResult): TemplateResult | string {
    const hl = this.hass;
    const attrs = hl?.states[this.entityId()]?.attributes;
    const budget = (attrs && readDayBudget(attrs)?.today.budget) ?? 0;
    const count = daysOfBudget(this._amount, budget);
    return count && this._amount > before.left_today
      ? html`<p class="m-0 text-[15px] text-ink">
          ${t(hl, "money.spend.days", { count })}
        </p>`
      : "";
  }

  private _verdict({ before, after, period }: PreviewResult): TemplateResult {
    const hl = this.hass;
    if (after.shortfall > 0)
      return notice(
        t(hl, "money.spend.no", {
          amount: exactEuros(hl, after.shortfall),
          date: date(hl, period.payday),
        }),
        "over",
      );
    // Today's budget covers it when the days after keep their amount.
    if (after.per_day === before.per_day)
      return notice(`✓ ${t(hl, "money.spend.fits")}`, "good");
    return notice(
      `✓ ${t(hl, "money.spend.yes", {
        amount: euros(hl, after.per_day),
        date: date(hl, after.parts[1]?.start ?? period.payday),
      })}`,
      "good",
    );
  }

  private _perDay(p: PreviewResult): TemplateResult {
    const hl = this.hass;
    const usual = p.usual_per_day;
    return html`<section class="grid grid-cols-1 gap-3">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3">
        ${sectionTitle(t(hl, "money.spend.per_day"))}
        ${
          usual
            ? html`<span class="text-[13px] text-ink2"
                >${t(hl, "money.today.full_bar", {
                  amount: euros(hl, usual),
                })}</span
              >`
            : ""
        }
      </div>
      ${this._bars(p, "now")} ${this._bars(p, "after")}
    </section>`;
  }

  /** One bar, or one for each part of the period with its own amount. */
  private _bars(p: PreviewResult, when: "now" | "after"): TemplateResult {
    const hl = this.hass;
    const { per_day: perDay, parts } = when === "now" ? p.before : p.after;
    const label = t(hl, `money.spend.${when}`);
    const amount = (n: number): TemplateResult => this._amountBar(p, n, when);
    if (parts.length < 2)
      return html`<div
        class="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 text-[15px]"
      >
        <span class="text-ink2">${label}</span>${amount(perDay)}
      </div>`;
    return html`<div class="grid grid-cols-1 gap-2 text-[15px] text-ink2">
      ${label}
      ${parts.map(
        (part) =>
          html`<div
            class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3"
          >
            <span class="col-span-2 text-[13px]"
              >${t(hl, "money.calc.range", {
                from: date(hl, part.start),
                to: date(hl, part.end),
                count: part.days,
              })}</span
            >${amount(part.per_day)}
          </div>`,
      )}
    </div>`;
  }

  private _amountBar(
    p: PreviewResult,
    perDay: number,
    when: "now" | "after",
  ): TemplateResult {
    // Without a usual day the amount per day now fills its bar.
    const full = p.usual_per_day || p.before.per_day || 1;
    const tone = budgetTone(perDay, p.usual_per_day);
    const fill = when === "now" ? "bg-muted" : TONE[tone].fill;
    return html`${bar(perDay / full, fill, "h-3")}
      <span
        class="${cx(
          "min-w-[64px] text-right font-semibold tabular-nums",
          tone === "over" ? "text-red" : "text-ink",
        )}"
        >${exactEuros(this.hass, perDay)}</span
      >`;
  }

  /** Today, the period, the bills and the savings once it is bought. */
  private _rest(p: PreviewResult): TemplateResult {
    const hl = this.hass;
    const { before, after } = p;
    const short = after.shortfall > 0;
    const left = (label: string, was: number, is: number): TemplateResult =>
      row(t(hl, label), exactEuros(hl, is), {
        sub: t(hl, "money.save.total_sub", { amount: exactEuros(hl, was) }),
        tone: is < 0 ? TONE.over.text : TONE.plain.text,
      });
    const safe = (label: string, sub: string, word: string): TemplateResult =>
      row(t(hl, label), t(hl, short ? "money.spend.at_risk" : word), {
        sub,
        tone: TONE[short ? "over" : "good"].text,
      });
    return rowSection(
      t(hl, "money.spend.rest"),
      "",
      html`${left("money.why.left", before.left_today, after.left_today)}
      ${left("money.calc.remaining", before.left_to_spend, after.left_to_spend)}
      ${safe(
        "money.flow.bills",
        t(hl, "money.spend.until", {
          amount: exactEuros(hl, p.bills),
          date: date(hl, p.period.until),
        }),
        "money.spend.covered",
      )}
      ${
        after.save_on && after.to_save > 0
          ? safe(
              "money.calc.line.savings",
              t(hl, "money.spend.saving", {
                amount: exactEuros(hl, after.to_save),
                date: date(hl, after.save_on),
              }),
              "money.spend.same",
            )
          : ""
      }`,
    );
  }

  /** What helps when it is too much; savings only when there is enough. */
  private _options({ before, after, period }: PreviewResult): TemplateResult {
    const hl = this.hass;
    const saved = after.from_savings;
    return html`<section class="grid grid-cols-1 gap-1.5">
      ${sectionTitle(t(hl, "money.spend.options"))}
      <ul
        class="m-0 grid list-disc gap-1.5 pl-5 text-[15px] leading-normal text-ink"
      >
        <li>${t(hl, "money.spend.wait", { date: day(hl, period.payday) })}</li>
        ${
          saved
            ? html`<li>
                ${t(hl, "money.spend.savings", {
                  amount: exactEuros(hl, saved.amount),
                  later: exactEuros(hl, saved.per_payday),
                  before: exactEuros(hl, before.per_payday ?? 0),
                })}
              </li>`
            : ""
        }
      </ul>
    </section>`;
  }
}
