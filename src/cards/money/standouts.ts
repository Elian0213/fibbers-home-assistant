/* ================================================================== *
 * fibbers-standouts — the month the Past page shows compared with usual:
 * the categories Fibbers Bridge flags above or below usual, above first,
 * and the savings when they stand out too. Each opens its window.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import { openFinanceDialog } from "./finance/dialog-body";
import { signedEuros } from "./finance/format";
import { icon, type IconName } from "./finance/icons";
import { categoryName } from "./finance/labels";
import { cardTitle, sectionNote, TONE, usualTone } from "./finance/parts";
import {
  PastCard,
  type PastCardConfig,
  type PastView,
} from "./finance/past-card";
import { savingsDialog } from "./finance/savings";
import {
  fromUsual,
  standouts,
  type CategoryMonth,
  type SpendingMonth,
} from "./finance/spending";

// The category list has the rest.
const SHOWN = 3;

/** What was different from usual in the month shown. */
@customElement("fibbers-standouts")
export class FibbersStandouts extends PastCard {
  protected readonly grid = { rows: 4 };

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-standouts" };
  }

  /** Up to three categories, then the savings. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    const lines = standouts(table, index)
      .slice(0, SHOWN)
      .map((c) => this._category(c, m));
    if (m.savedFlag === "above" || m.savedFlag === "below")
      lines.push(this._savings(m.saved, table.savings.average));
    return html`${cardTitle(t(hl, "money.standouts.title"))}
    ${
      lines.length
        ? html`<ul class="m-0 grid list-none grid-cols-1 gap-1 p-0">
            ${lines.map((line) => html`<li>${line}</li>`)}
          </ul>`
        : sectionNote(
            m.partial
              ? t(hl, "money.standouts.running")
              : t(hl, "money.standouts.none"),
          )
    }`;
  }

  private _category(c: CategoryMonth, m: SpendingMonth): TemplateResult {
    return this._line(
      c.flag === "below" ? "down" : "up",
      categoryName(this.hass, c.label),
      fromUsual(c.value, c.average),
      TONE[usualTone(c.flag)].text,
      () => this.openCategory(c, m),
    );
  }

  private _savings(saved: number, usual: number): TemplateResult {
    const hl = this.hass;
    return this._line(
      "toSavings",
      t(hl, "money.accounts.savings"),
      fromUsual(saved, usual),
      TONE.savings.text,
      () => openFinanceDialog(this, "savings", savingsDialog(hl)),
    );
  }

  private _line(
    name: IconName,
    label: string,
    difference: number,
    tone: string,
    onTap: () => void,
  ): TemplateResult {
    return html`<button
      type="button"
      class="${cx(
        "flex min-h-[52px] w-full items-center gap-3 border-0 bg-transparent px-0 py-1.5 text-left",
        pressable({ hover: "bright" }),
      )}"
      @click=${onTap}
    >
      ${icon(name, { size: 20, stroke: 2, cls: tone })}
      <span class="min-w-0 flex-1 text-[15px] font-semibold text-ink"
        >${label}</span
      >
      <span class="${cx("shrink-0 text-[17px] font-bold tabular-nums", tone)}"
        >${signedEuros(this.hass, difference)}</span
      >
      ${icon("open", { cls: "text-ink2" })}
    </button>`;
  }
}
