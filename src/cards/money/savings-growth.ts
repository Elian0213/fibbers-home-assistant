/* ================================================================== *
 * fibbers-savings-growth — the savings after each pay period as bars from
 * zero, with what was added as a brighter block on top, or what was taken
 * out as a dashed one. A tap shows that period on the whole page. A phone
 * has room for six, which move along; a wide card for twelve.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import {
  compact,
  date,
  euros,
  monthShort,
  signedEuros,
} from "./finance/format";
import { bigHeading } from "./finance/parts";
import type { PastCardConfig, PastView } from "./finance/past-card";
import {
  barLabels,
  growthBars,
  shownPeriods,
  type GrowthBar,
} from "./finance/pay-periods";
import { PeriodCard } from "./finance/period-card";
import { PHONE_MONTHS, type SpendingMonth } from "./finance/spending";

const WIDE_PERIODS = 12;

// The longest amount that fits above a bar on a phone: "+€1,000".
const FITS = 8;

/** How much was saved, period by period. */
@customElement("fibbers-savings-growth")
export class FibbersSavingsGrowth extends PeriodCard {
  protected readonly grid = { rows: 5 };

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
    const amounts = bars.map((b) => signedEuros(hl, b.change));
    const short = amounts.some((a) => a.length > FITS);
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
              ${this._bar(b, months[i], i === index, {
                name: labels[i].day
                  ? date(hl, b.start)
                  : monthShort(hl, b.start.slice(0, 7)),
                amount: amounts[i],
                short,
              })}
            </li>`,
        )}
      </ol>`;
  }

  private _bar(
    b: GrowthBar,
    m: SpendingMonth,
    shown: boolean,
    { name, amount, short }: { name: string; amount: string; short: boolean },
  ): TemplateResult {
    const hl = this.hass;
    return html`<button
      type="button"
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
              "mb-1 whitespace-nowrap text-[12px] font-bold leading-5 tabular-nums @[1000px]:text-[16px]",
              // The longest one that fits is a pixel smaller.
              amount.length < FITS && "@[370px]:text-[13px]",
              b.taken ? "text-red" : "text-blueink",
            )}"
            ><span
              class="${cx("hidden @[720px]:inline", !short && "@[370px]:inline")}"
              >${amount}</span
            ><span class="${cx("@[720px]:hidden", !short && "@[370px]:hidden")}"
              >${`${b.change > 0 ? "+" : ""}${compact(hl, b.change)}`}</span
            ></span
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
