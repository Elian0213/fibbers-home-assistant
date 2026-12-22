/* ================================================================== *
 * fibbers-category-list — where the money of the month the Past page
 * shows went: the categories, largest first, with an arrow when one is
 * above or below usual. A category opens its window; the buttons below
 * show every category, the months in a table and the month's payments.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";

import { openFinanceDialog } from "./finance/dialog-body";
import { bar, usualArrow } from "./finance/figures";
import { euros } from "./finance/format";
import { icon } from "./finance/icons";
import { categoryName } from "./finance/labels";
import {
  actionButton,
  cardTitle,
  sectionNote,
  TONE,
  usualTone,
} from "./finance/parts";
import {
  PastCard,
  type PastCardConfig,
  type PastView,
} from "./finance/past-card";
import {
  categoriesIn,
  type CategoryMonth,
  type SpendingMonth,
} from "./finance/spending";

// The largest few; the first button shows the rest in place.
const SHOWN = 6;

const BUTTON = "flex-1 whitespace-nowrap px-2";

/** Where the money went in the month shown. */
@customElement("fibbers-category-list")
export class FibbersCategoryList extends PastCard {
  protected readonly grid = { rows: 8 };

  /** Every category, not only the largest. */
  @state() private _all = false;

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-category-list" };
  }

  /** The categories and the three ways on. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    const all = categoriesIn(table, index);
    const shown = this._all ? all : all.slice(0, SHOWN);
    return html`${cardTitle(t(hl, "money.categories.title"))}
      ${
        shown.length
          ? html`<ul class="m-0 grid list-none grid-cols-1 gap-1 p-0">
              ${shown.map(
                (c) =>
                  html`<li>${this._row(c, m, c.value / all[0].value)}</li>`,
              )}
            </ul>`
          : sectionNote(t(hl, "money.categories.none"))
      }
      <div class="flex flex-wrap gap-2">
        ${
          all.length > SHOWN
            ? actionButton(
                this._all
                  ? t(hl, "money.categories.fewer")
                  : t(hl, "money.categories.all", { count: all.length }),
                () => {
                  this._all = !this._all;
                },
                BUTTON,
              )
            : ""
        }
        ${actionButton(
          t(hl, "money.categories.table"),
          () => this._openTable(m),
          BUTTON,
        )}
        ${actionButton(
          t(hl, "money.categories.pay"),
          () => this._openPayments(m),
          BUTTON,
        )}
      </div>`;
  }

  private _openTable(m: SpendingMonth): void {
    openFinanceDialog(this, "month-table", {
      title: t(this.hass, "money.table.title"),
      wide: true,
      params: { basis: this.basis(), count: this.config.count, month: m.key },
    });
  }

  private _openPayments(m: SpendingMonth): void {
    openFinanceDialog(this, "payments", {
      title: t(this.hass, "money.categories.payments"),
      subtitle: this.monthName(m),
      params: { start: m.start, end: m.end },
    });
  }

  private _row(
    c: CategoryMonth,
    m: SpendingMonth,
    share: number,
  ): TemplateResult {
    const hl = this.hass;
    const tone = TONE[usualTone(c.flag)];
    return html`<button
      type="button"
      class="${cx(
        "flex w-full items-center gap-3 rounded-[12px] border-0 bg-transparent px-0 py-2 text-left text-ink",
        pressable({ hover: "bright" }),
      )}"
      @click=${() => this.openCategory(c, m)}
    >
      <span class="flex min-w-0 flex-1 flex-col gap-2">
        <span class="flex items-baseline justify-between gap-2">
          <span class="min-w-0 text-[15px] font-semibold"
            >${categoryName(hl, c.label)}</span
          >
          <span
            class="${cx("shrink-0 text-[17px] font-bold tabular-nums", tone.text)}"
            >${`${usualArrow(c.flag)}${euros(hl, c.value)}`}</span
          >
        </span>
        ${bar(share, tone.fill)}
      </span>
      ${icon("open", { cls: "text-ink2" })}
    </button>`;
  }
}
