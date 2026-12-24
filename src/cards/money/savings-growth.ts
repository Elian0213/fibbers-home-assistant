/* ================================================================== *
 * fibbers-savings-growth — the savings after each pay period as bars from
 * zero, with what was added as a brighter block on top, or what was taken
 * out as a dashed one. A tap shows that period on the whole page. A phone
 * has room for six, which move along; a wide card for twelve.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import {
  date,
  euros,
  monthShort,
  shortEuros,
  signedEuros,
} from "./finance/format";
import { bigHeading } from "./finance/parts";
import type { PastCardConfig, PastView } from "./finance/past-card";
import {
  amountForm,
  barLabels,
  growthBars,
  shownPeriods,
  type AmountForm,
  type GrowthBar,
} from "./finance/pay-periods";
import { PeriodCard } from "./finance/period-card";
import { PHONE_MONTHS, type SpendingMonth } from "./finance/spending";

const WIDE_PERIODS = 12;

// From here the amounts are larger, when they fit.
const WIDE_PX = 720;

// Room between an amount and the border of its bar, both sides together.
const MARGIN = 4;

const canvas = document.createElement("canvas").getContext("2d");

/** How much was saved, period by period. */
@customElement("fibbers-savings-growth")
export class FibbersSavingsGrowth extends PeriodCard {
  protected readonly grid = { rows: 5 };

  @state() private _form: AmountForm = { size: 13, short: false };

  // Another width can make room for the full amounts, or take it.
  private _resized = new ResizeObserver(() => this._fit());

  connectedCallback(): void {
    super.connectedCallback();
    this._resized.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resized.disconnect();
  }

  /** Measure again: another period can be shown. */
  protected updated(): void {
    this._fit();
  }

  private _fit(): void {
    const bars = [...(this.shadowRoot?.querySelectorAll("ol button") ?? [])]
      .filter((b): b is HTMLElement => b instanceof HTMLElement)
      .filter((b) => b.clientWidth);
    if (!bars.length || !canvas) return;
    const { fontFamily } = getComputedStyle(bars[0]);
    const form = amountForm(
      bars.map((b) => b.dataset.amount ?? ""),
      bars[0].clientWidth - MARGIN,
      this.clientWidth >= WIDE_PX ? 16 : 13,
      (text, size) => {
        canvas.font = `700 ${size}px ${fontFamily}`;
        return canvas.measureText(text).width;
      },
    );
    if (form.size !== this._form.size || form.short !== this._form.short)
      this._form = form;
  }

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-savings-growth" };
  }

  /** The savings after the period shown, and a bar per period. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    if (!table.savings.after)
      return this.error(t(hl, "money.state.old_bridge"), () =>
        this.table.refresh(),
      );
    const bars = growthBars(table);
    const title = t(hl, "money.growth.title");
    if (!bars.length)
      return html`${bigHeading(title)}
      ${this.empty(t(hl, "money.state.unknown"))}`;
    const phone = shownPeriods(bars.length, index, PHONE_MONTHS);
    const wide = shownPeriods(bars.length, index, WIDE_PERIODS);
    const within = (i: number, [first, last]: [number, number]): boolean =>
      i >= first && i <= last;
    const labels = barLabels(bars.map((b) => b.start));
    return html`${bigHeading(
        title,
        html`<span
          class="text-[24px] font-bold leading-tight tabular-nums text-blueink @[720px]:text-[28px]"
          >${euros(hl, bars[index].after)}</span
        >`,
      )}
      <ol
        class="m-0 grid auto-cols-fr grid-flow-col list-none gap-0.5 p-0 [--bar:162px] @[720px]:gap-2 @[720px]:[--bar:182px]"
      >
        ${bars.map(
          (b, i) =>
            html`<li
              class="${cx(
                "min-w-0",
                !within(i, phone) && "hidden",
                within(i, wide) ? "@[720px]:block" : "@[720px]:hidden",
              )}"
            >
              ${this._bar(b, months[i], i === index, labels[i].day ? date(hl, b.start) : monthShort(hl, b.start.slice(0, 7)))}
            </li>`,
        )}
      </ol>`;
  }

  private _bar(
    b: GrowthBar,
    m: SpendingMonth,
    shown: boolean,
    name: string,
  ): TemplateResult {
    const hl = this.hass;
    const amount = signedEuros(hl, b.change);
    const { size, short } = this._form;
    return html`<button
      type="button"
      data-amount=${amount}
      aria-pressed=${shown ? "true" : "false"}
      class="${cx(
        "block w-full min-w-0 rounded-[14px] border p-0 text-center",
        shown ? "border-blue bg-bluebg" : "border-transparent bg-transparent",
        pressable({ hover: "bright" }),
      )}"
      @click=${() => this.month.select(b.key)}
    >
      <span class="sr-only"
        >${t(hl, `money.growth.${b.taken ? "taken" : "added"}`, {
          amount,
          name,
          from: date(hl, b.start),
          until: date(hl, this.lastDay(m)),
          after: euros(hl, b.after),
        })}</span
      >
      <span class="contents" aria-hidden="true">
        <span
          class="flex h-[190px] flex-col items-center justify-end @[720px]:h-[210px]"
        >
          <span
            class="${cx(
              "mb-1 whitespace-nowrap font-bold leading-5 tabular-nums",
              b.taken ? "text-red" : "text-blueink",
            )}"
            style="font-size: ${size}px"
            >${short ? shortEuros(hl, b.change) : amount}</span
          >
          ${
            b.block
              ? html`<span
                  class="${cx(
                    "mb-0.5 block w-4/5 max-w-[70px]",
                    b.taken
                      ? "min-h-[4px] border-2 border-dashed border-red"
                      : "min-h-[3px] rounded-[2px] rounded-t-[7px] bg-blue",
                  )}"
                  style="height: calc(var(--bar) * ${b.block})"
                ></span>`
              : ""
          }
          <span
            class="${cx(
              "block w-4/5 max-w-[70px] bg-blueline",
              b.block ? "rounded-t-[2px]" : "rounded-t-[7px]",
            )}"
            style="height: calc(var(--bar) * ${b.rest})"
          ></span>
        </span>
        <span
          class="${cx(
            "block whitespace-nowrap pb-2 pt-1.5 text-[13px] leading-[18px] @[370px]:text-[14px]",
            shown ? "font-bold text-ink" : "text-ink2",
          )}"
          >${name}</span
        >
      </span>
    </button>`;
  }
}
