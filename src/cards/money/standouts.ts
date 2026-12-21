/* ================================================================== *
 * fibbers-standouts — "What was different from usual?" The categories
 * Fibbers Bridge flags above or below usual in the month the Past page
 * shows, above first. Each opens the category dialog.
 * ================================================================== */
import { html, svg, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { openFinanceDialog } from "./finance/dialog-body";
import { euros } from "./finance/format";
import { cardTitle, TONE, usualTone } from "./finance/parts";
import {
  PastCard,
  type PastCardConfig,
  type PastView,
} from "./finance/past-card";
import {
  standouts,
  type CategoryMonth,
  type SpendingMonth,
} from "./finance/spending";

const SCHEMA = [
  {
    name: "basis",
    selector: { select: { options: ["month", "period"], mode: "dropdown" } },
  },
  { name: "count", selector: { number: { min: 1, max: 13, mode: "box" } } },
  { name: "group", selector: { text: {} } },
];

// Three, so the card keeps to three numbers; the category list has the rest.
const SHOWN = 3;

const ARROW = {
  above: "M12 19V5M6 11l6-6 6 6",
  below: "M12 5v14M6 13l6 6 6-6",
};

/** What was different from usual in the month shown. */
@customElement("fibbers-standouts")
export class FibbersStandouts extends PastCard {
  protected readonly grid = { columns: 5, rows: 4 };

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-standouts" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question and up to three stand-outs. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    const items = standouts(table, index).slice(0, SHOWN);
    let none = "";
    if (m.partial) none = t(hl, "money.standouts.running");
    else if (!items.length)
      none = t(hl, "money.standouts.none", { month: this.monthName(m) });
    return html`${cardTitle(
      t(hl, "money.standouts.title"),
      html`<span class="text-[13px] text-ink2">${this.monthName(m)}</span>`,
    )}
    ${
      none
        ? html`<p class="m-0 text-[15px] text-ink2">${none}</p>`
        : html`<ul class="m-0 grid list-none gap-1 p-0">
            ${items.map((c) => html`<li>${this._item(c, m)}</li>`)}
          </ul>`
    }`;
  }

  private _item(c: CategoryMonth, m: SpendingMonth): TemplateResult {
    const hl = this.hass;
    const dir = c.flag === "below" ? "below" : "above";
    const tone = usualTone(c.flag);
    return html`<button
      type="button"
      class="${cx(
        "flex w-full items-start gap-3 rounded-[12px] px-1 py-2 text-left",
        pressable({ hover: "bright" }),
      )}"
      @click=${() =>
        openFinanceDialog(this, "category", {
          title: `${c.label}: ${euros(hl, c.value)}`,
          subtitle: this.monthName(m),
          params: {
            category: c.key,
            start: m.start,
            end: m.end,
            basis: this.basis(),
            count: this.config.count,
          },
        })}
    >
      <span
        class="${cx("grid size-9 shrink-0 place-items-center rounded-[10px]", TONE[tone].soft)}"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          ${svg`<path d=${ARROW[dir]}></path>`}
        </svg>
      </span>
      <span class="min-w-0">
        <span class="block text-[15px] font-semibold text-ink"
          >${t(hl, `money.standouts.${dir}`, { category: c.label })}</span
        >
        <span class="block text-[13.5px] text-ink2"
          >${t(hl, "money.standouts.amount", { amount: euros(hl, c.value) })}</span
        >
      </span>
    </button>`;
  }
}
