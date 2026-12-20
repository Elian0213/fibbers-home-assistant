/* ================================================================== *
 * fibbers-bank-breakdown — the generic query card over fibbers-bridge's
 * `bank_query`: any range, one or two dimensions, filters, a list, bars or a
 * table, an optional comparison and a "Categorie" button for payees still in
 * "overig". A preset fills the query keys; the editor's preset select writes
 * them out so they can be tweaked.
 *
 *   type: custom:fibbers-bank-breakdown
 *   preset: boodschappen_per_winkel
 *   compare: previous
 *
 * Pure helpers: bank-breakdown-query.ts; templates: bank-breakdown-views.ts;
 * the category sheet: bank-category-sheet.ts.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { openModal } from "@core/body-sheet";
import { formEditor } from "@core/editor";
import { inEditor } from "@core/in-editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { BankQuery } from "./bank-api";
import {
  DIMENSIONS,
  PRESET_KEYS,
  applyPreset,
  buildQuery,
  compareTotals,
  dimsOf,
  parseRange,
  periodShares,
  previousQuery,
  resolveConfig,
  type BreakdownConfig,
} from "./bank-breakdown-query";
import {
  breakdownList,
  breakdownTable,
  compareLine,
  rangeText,
  type BreakdownData,
} from "./bank-breakdown-views";
import { BankCard } from "./bank-card";
import { bankNotice, queryNotice } from "./bank-views";
import { FIXED_CATEGORIES, FLEX_CATEGORIES, isoDay } from "./model";
import { heading } from "./money-card";

const CATEGORY_OPTIONS = [
  ...FLEX_CATEGORIES,
  ...FIXED_CATEGORIES,
  "salaris",
  "sparen",
];

const SCHEMA = [
  {
    name: "preset",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "deze_periode", label: "This pay period" },
          { value: "boodschappen_per_winkel", label: "Groceries per store" },
          { value: "top_winkels", label: "Top shops" },
          { value: "zonder_categorie", label: "Not categorised yet" },
          { value: "dertien_maanden", label: "Last 13 months" },
          { value: "laatste_7_dagen", label: "Last 7 days" },
        ],
      },
    },
  },
  { name: "title", selector: { text: {} } },
  {
    name: "range",
    selector: {
      select: {
        mode: "dropdown",
        custom_value: true,
        options: [
          { value: "period:0", label: "This pay period" },
          { value: "period:-1", label: "Previous pay period" },
          { value: "days:7", label: "Last 7 days" },
          { value: "days:30", label: "Last 30 days" },
          { value: "months:3", label: "Last 3 months" },
          { value: "months:13", label: "Last 13 months" },
        ],
      },
    },
  },
  {
    name: "group_by",
    selector: { select: { multiple: true, options: DIMENSIONS } },
  },
  {
    name: "view",
    selector: { select: { options: ["list", "bars", "table"] } },
  },
  {
    name: "compare",
    selector: { select: { options: ["none", "previous", "split"] } },
  },
  { name: "limit", selector: { number: { min: 1, max: 100, mode: "box" } } },
  {
    type: "expandable",
    name: "",
    title: "Filters",
    schema: [
      {
        name: "kinds",
        selector: {
          select: {
            multiple: true,
            options: [
              "spend",
              "refund",
              "own",
              "savings",
              "salary",
              "extra_income",
            ],
          },
        },
      },
      {
        name: "categories",
        selector: {
          select: {
            multiple: true,
            custom_value: true,
            options: CATEGORY_OPTIONS,
          },
        },
      },
      {
        name: "exclude_categories",
        selector: {
          select: {
            multiple: true,
            custom_value: true,
            options: CATEGORY_OPTIONS,
          },
        },
      },
      {
        name: "accounts",
        selector: {
          select: { multiple: true, custom_value: true, options: [] },
        },
      },
      { name: "search", selector: { text: {} } },
      { name: "category_action", selector: { boolean: {} } },
    ],
  },
];

/**
 * The form editor, plus: picking another preset replaces the query keys with
 * the preset's, so the fields show what the preset does.
 */
function presetEditor(el: LovelaceCardEditor): LovelaceCardEditor {
  let current: BreakdownConfig | undefined;
  const set = el.setConfig.bind(el);
  const editor = el;
  editor.setConfig = (c) => {
    current = c;
    set(c);
  };
  const ours = new WeakSet<Event>();
  el.addEventListener("config-changed", (ev) => {
    if (ours.has(ev)) return;
    const next = (ev as CustomEvent<{ config: BreakdownConfig }>).detail.config;
    const filled = applyPreset(current, next);
    if (filled === next) return;
    ev.stopImmediatePropagation();
    const out = new CustomEvent("config-changed", {
      detail: { config: filled },
      bubbles: true,
      composed: true,
    });
    ours.add(out);
    el.dispatchEvent(out);
  });
  return el;
}

/** Totals from `bank_query` as a list, bars or a table, with an optional comparison. */
@customElement("fibbers-bank-breakdown")
export class FibbersBankBreakdown extends BankCard<BreakdownConfig> {
  static getStubConfig(): BreakdownConfig {
    return { type: "custom:fibbers-bank-breakdown", preset: "deze_periode" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return presetEditor(formEditor(SCHEMA));
  }

  private _cfg(): BreakdownConfig {
    return resolveConfig(this.config);
  }

  private _q = new BankQuery(
    this,
    () =>
      this.config
        ? ["bank_query", { ...this.entry(), ...buildQuery(this._cfg()) }]
        : null,
    this.bankOpts(),
  );

  private _prev = new BankQuery(
    this,
    () =>
      this.config && this._cfg().compare === "previous"
        ? [
            "bank_query",
            {
              ...this.entry(),
              ...previousQuery(this._cfg(), isoDay(new Date())),
            },
          ]
        : null,
    this.bankOpts(),
  );

  private _periods = new BankQuery(
    this,
    () =>
      this.config && this._splitMode()
        ? ["bank_periods", { ...this.entry(), count: 7 }]
        : null,
    this.bankOpts(),
  );

  // "Boven/binnen verdeling" only makes sense per category.
  private _splitMode(): boolean {
    const c = this._cfg();
    const dims = dimsOf(c);
    return c.compare === "split" && dims.length === 1 && dims[0] === "category";
  }

  private _openCategory = (shop: string): void => {
    if (!this.hass || inEditor(this)) return;
    openModal({
      title: t(this.hass, "finance.breakdown.rule_title"),
      subtitle: shop,
      icon: "solar:tag-bold-duotone",
      cards: [
        {
          type: "custom:fibbers-bank-category-sheet",
          shop,
          bank: this.config.bank,
          entry_id: this.config.entry_id,
        },
      ],
      hass: this.hass,
      wide: false,
    });
  };

  private _title(c: BreakdownConfig): string {
    if (c.title) return c.title;
    const preset = c.preset && PRESET_KEYS.includes(c.preset) ? c.preset : null;
    return t(
      this.hass,
      preset ? `finance.breakdown.preset.${preset}` : "finance.breakdown.title",
    );
  }

  private _comparison(): TemplateResult | typeof nothing {
    const cur = this._q.value;
    const prev = this._prev.value;
    if (!cur || !prev || this._cfg().compare !== "previous") return nothing;
    return compareLine(
      this.hass,
      compareTotals(cur, prev, isoDay(new Date())),
      parseRange(this._cfg().range),
    );
  }

  private _body(): unknown {
    const hl = this.hass;
    const notice = queryNotice(hl, this._q);
    if (notice) return notice;
    const result = this._q.value!;
    if (!result.rows.length)
      return bankNotice(t(hl, "finance.breakdown.empty"));
    const cfg = this._cfg();
    const dims = dimsOf(cfg);
    const periods = this._splitMode()
      ? this._periods.value?.periods
      : undefined;
    const data: BreakdownData = {
      cfg,
      dims,
      result,
      shares: periods
        ? periodShares(
            periods,
            result.rows.map((r) => r.key.category ?? ""),
          )
        : undefined,
      onCategory: this._openCategory,
    };
    const view =
      cfg.view === "table"
        ? breakdownTable(hl, data)
        : breakdownList(hl, data, cfg.view === "bars");
    return html`${this._comparison()} ${view}`;
  }

  /** The heading and the card body. */
  protected content(): TemplateResult {
    const range = this._q.value?.range;
    return html`${heading(
      "solar:chart-square-bold-duotone",
      this._title(this._cfg()),
      range
        ? html`<span class="flex-none text-[11px] tabular-nums text-muted"
            >${rangeText(this.hass, range)}</span
          >`
        : nothing,
    )}
    ${this._body()}`;
  }
}
