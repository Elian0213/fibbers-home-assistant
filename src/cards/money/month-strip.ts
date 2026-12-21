/* ================================================================== *
 * fibbers-month-strip — "Which months were heavy?" A bar per month of what
 * was spent, red when the bridge calls it above usual and green when
 * below, with what went to savings on top. Tapping a month shows it on
 * every Past card of the same group. Takes over fibbers-savings-history.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { compact, euros, signedEuros } from "./finance/format";
import { cardTitle, TONE, usualTone, usualWord } from "./finance/parts";
import {
  PastCard,
  type PastCardConfig,
  type PastView,
} from "./finance/past-card";
import type { SpendingMonth } from "./finance/spending";

const SCHEMA = [
  {
    name: "basis",
    selector: { select: { options: ["month", "period"], mode: "dropdown" } },
  },
  { name: "count", selector: { number: { min: 1, max: 13, mode: "box" } } },
  { name: "group", selector: { text: {} } },
];

// The bars' track, in px: the heaviest month fills it.
const BAR_PX = 120;

/** Thirteen months side by side; one is the month the page shows. */
@customElement("fibbers-month-strip")
export class FibbersMonthStrip extends PastCard {
  protected readonly grid = { columns: 12, rows: 5 };

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-month-strip" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question, the usual month, the bars and what their colours mean. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const top = Math.max(1, ...months.map((m) => m.spent));
    return html`${cardTitle(
        t(hl, "money.strip.title"),
        html`<span class="text-[13px] text-ink2"
          >${t(hl, "money.strip.usual", {
            amount: euros(hl, table.total.average),
          })}</span
        >`,
      )}
      <div class="fib-scroll overflow-x-auto [direction:rtl]">
        <div
          class="grid min-w-[680px] gap-1 [direction:ltr]"
          style="grid-template-columns:repeat(${months.length},minmax(48px,1fr))"
        >
          ${months.map((m, i) => this._month(m, i === index, top))}
        </div>
      </div>
      <div class="flex flex-wrap gap-4 text-[12.5px] text-ink2">
        ${this._key("bg-muted", t(hl, "money.strip.key_usual"))}
        ${this._key(TONE.over.fill, t(hl, "money.strip.key_above"))}
        ${this._key(TONE.good.fill, t(hl, "money.strip.key_below"))}
        <span>${t(hl, "money.strip.key_saved")}</span>
      </div>`;
  }

  private _month(
    m: SpendingMonth,
    shown: boolean,
    top: number,
  ): TemplateResult {
    const hl = this.hass;
    const tone = usualTone(m.spentFlag);
    const fill = tone === "plain" ? "bg-muted" : TONE[tone].fill;
    return html`<button
      type="button"
      class="${cx(
        "flex min-w-0 flex-col items-center gap-1.5 rounded-[12px] border px-0.5 py-2 text-ink",
        shown ? "border-accentline bg-accentbg" : "border-transparent",
        pressable({ hover: "bright" }),
      )}"
      aria-pressed=${shown ? "true" : "false"}
      aria-label=${t(hl, "money.strip.label", {
        month: this.monthName(m),
        spent: euros(hl, m.spent),
        usual: usualWord(hl, m.spentFlag),
        saved: signedEuros(hl, m.saved),
      })}
      @click=${() => this.month.select(m.key)}
    >
      <span
        class="${cx(
          "text-[11.5px] font-bold tabular-nums",
          TONE[m.saved < 0 ? "over" : "savings"].text,
        )}"
        >${m.saved ? compact(hl, m.saved) : "–"}</span
      >
      <span
        class="flex w-3/5 max-w-[34px] items-end"
        style="height:${BAR_PX}px"
      >
        <span
          class="${cx("block w-full rounded-md", fill, m.partial && "opacity-50")}"
          style="height:${Math.max(2, (m.spent / top) * BAR_PX)}px"
        ></span>
      </span>
      <span class="text-[12px] font-semibold tabular-nums"
        >${compact(hl, m.spent)}</span
      >
      <span class="text-[12px] text-ink2">${this.monthLabel(m)}</span>
    </button>`;
  }

  private _key(fill: string, text: string): TemplateResult {
    return html`<span class="flex items-center gap-1.5"
      ><span class="${cx("size-2.5 rounded-[3px]", fill)}"></span>${text}</span
    >`;
  }
}
