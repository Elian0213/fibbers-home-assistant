/* ================================================================== *
 * fibbers-category-list — "Where did it go?" The categories of the month
 * the Past page shows, largest first, each against its usual in a word.
 * A category opens its months and shops; below are every category, the
 * month-by-month table and the month's payments. Takes over
 * fibbers-bank-breakdown.
 * ================================================================== */
import { html, svg, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { openFinanceDialog } from "./finance/dialog-body";
import { euros } from "./finance/format";
import {
  actionButton,
  cardTitle,
  pill,
  usualTone,
  usualWord,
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

const SCHEMA = [
  {
    name: "basis",
    selector: { select: { options: ["month", "period"], mode: "dropdown" } },
  },
  { name: "count", selector: { number: { min: 1, max: 13, mode: "box" } } },
  { name: "group", selector: { text: {} } },
];

// The largest few; "All categories" shows the rest in place.
const SHOWN = 6;

/** Where the money went in the month shown. */
@customElement("fibbers-category-list")
export class FibbersCategoryList extends PastCard {
  protected readonly grid = { columns: 7, rows: 8 };

  /** Every category, not only the largest. */
  @state() private _all = false;

  static getStubConfig(): PastCardConfig {
    return { type: "custom:fibbers-category-list" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question, the categories and the three ways on. */
  protected past({ table, months, index }: PastView): TemplateResult {
    const hl = this.hass;
    const m = months[index];
    const all = categoriesIn(table, index);
    const shown = this._all ? all : all.slice(0, SHOWN);
    const top = Math.max(1, ...all.map((c) => c.value));
    return html`${cardTitle(
        t(hl, "money.categories.title"),
        html`<span class="text-[13px] text-ink2">${this.monthName(m)}</span>`,
      )}
      ${
        shown.length
          ? html`<ul class="m-0 grid list-none gap-2 p-0">
              ${shown.map((c) => html`<li>${this._row(c, m, top)}</li>`)}
            </ul>`
          : html`<p class="m-0 text-[15px] text-ink2">
              ${t(hl, "money.categories.none", { month: this.monthName(m) })}
            </p>`
      }
      <div class="flex flex-wrap gap-2.5">
        ${
          all.length > SHOWN
            ? actionButton(
                this._all
                  ? t(hl, "money.categories.fewer")
                  : t(hl, "money.categories.all", { count: all.length }),
                () => {
                  this._all = !this._all;
                },
              )
            : ""
        }
        ${actionButton(t(hl, "money.categories.table"), () =>
          openFinanceDialog(this, "month-table", {
            title: t(hl, "money.categories.table"),
            wide: true,
            params: { basis: this.basis(), count: this.config.count },
          }),
        )}
        ${actionButton(t(hl, "money.categories.payments"), () =>
          openFinanceDialog(this, "payments", {
            title: t(hl, "money.categories.payments"),
            subtitle: this.monthName(m),
            params: { start: m.start, end: m.end },
          }),
        )}
      </div>`;
  }

  private _row(
    c: CategoryMonth,
    m: SpendingMonth,
    top: number,
  ): TemplateResult {
    const hl = this.hass;
    const tone = usualTone(c.flag);
    return html`<button
      type="button"
      class="${cx(
        "flex w-full items-center gap-3 rounded-[14px] border border-line bg-card2 px-3.5 py-3 text-left text-ink",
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
      <span class="flex min-w-0 flex-1 flex-col gap-1.5">
        <span class="flex items-center justify-between gap-2">
          <span class="truncate text-[15px] font-semibold">${c.label}</span>
          ${
            tone === "plain"
              ? html`<span class="whitespace-nowrap text-[12.5px] text-ink2"
                  >${usualWord(hl, c.flag)}</span
                >`
              : pill(usualWord(hl, c.flag), tone)
          }
        </span>
        <span class="h-2 overflow-hidden rounded-full bg-track">
          <span
            class="block h-full rounded-full bg-muted"
            style="width:${(c.value / top) * 100}%"
          ></span>
        </span>
      </span>
      <span class="w-16 shrink-0 text-right text-[16px] font-bold tabular-nums"
        >${euros(hl, c.value)}</span
      >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="shrink-0 text-ink2"
        aria-hidden="true"
      >
        ${svg`<path d="M9 6l6 6-6 6"></path>`}
      </svg>
    </button>`;
  }
}
