/* ================================================================== *
 * fibbers-month-strip — what was spent per month, as bars: above usual is
 * red with an arrow up, below green with an arrow down. A tap shows that
 * month on every Past card of the same group. A phone has room for six
 * months, which move along with an older one.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import { usualArrow } from "./finance/figures";
import { compact, euros, signedEuros } from "./finance/format";
import { cardTitle, TONE, usualTone, usualWord } from "./finance/parts";
import {
  columnLabel,
  PastCard,
  type PastCardConfig,
  type PastView,
} from "./finance/past-card";
import {
  PHONE_MONTHS,
  phoneStart,
  type SpendingMonth,
} from "./finance/spending";

/** Months side by side; one is the month the page shows. */
@customElement("fibbers-month-strip")
export class FibbersMonthStrip extends PastCard {
  protected readonly grid = { rows: 5 };

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-month-strip" };
  }

  /** The usual month and a bar per month. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const top = Math.max(1, ...months.map((m) => m.spent));
    const first = phoneStart(months.length, index);
    return html`${cardTitle(
        t(hl, "money.strip.title"),
        t(hl, "money.today.usual_line", {
          amount: euros(hl, table.total.average),
        }),
      )}
      <ol class="m-0 grid auto-cols-fr grid-flow-col list-none gap-1 p-0">
        ${months.map((m, i) => {
          const onPhone = i >= first && i < first + PHONE_MONTHS;
          return html`<li
            class="${cx("min-w-0", !onPhone && "hidden @[720px]:block")}"
          >
            ${this._month(m, i === index, m.spent / top)}
          </li>`;
        })}
      </ol>`;
  }

  private _month(
    m: SpendingMonth,
    shown: boolean,
    share: number,
  ): TemplateResult {
    const hl = this.hass;
    return html`<button
      type="button"
      aria-pressed=${shown ? "true" : "false"}
      class="${cx(
        "flex w-full min-w-0 flex-col items-center gap-1.5 rounded-[14px] border px-0.5 py-2.5 text-ink",
        shown ? "border-accent bg-accentbg" : "border-transparent",
        pressable({ hover: "bright" }),
      )}"
      @click=${() => this.month.select(m.key)}
    >
      <span class="sr-only"
        >${t(hl, "money.strip.label", {
          month: this.monthName(m),
          spent: euros(hl, m.spent),
          usual: usualWord(hl, m.spentFlag),
          saved: signedEuros(hl, m.saved),
        })}</span
      >
      <span class="contents" aria-hidden="true">
        <span
          class="flex h-[112px] w-3/5 max-w-[44px] items-end @[720px]:h-[136px]"
        >
          <span
            class="${cx(
              "block w-full rounded-[8px]",
              TONE[usualTone(m.spentFlag)].fill,
              m.partial && "opacity-60",
            )}"
            style="height: ${100 * Math.max(0, share)}%"
          ></span>
        </span>
        <span class="whitespace-nowrap text-[14px] font-semibold tabular-nums"
          >${`${usualArrow(m.spentFlag)}${compact(hl, m.spent)}`}</span
        >
        <span
          class="${cx(
            "text-[13px]",
            shown ? "font-semibold text-ink" : "text-ink2",
          )}"
          >${columnLabel(hl, this.basis(), m)}</span
        >
      </span>
    </button>`;
  }
}
