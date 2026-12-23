/* ================================================================== *
 * fibbers-finance-title — the name of a finance page, its only h1, with at
 * most one short fact beside it: today's date, the days left until the
 * savings goal, or when a bank was last read.
 * ================================================================== */
import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { hassChanged } from "@shared/hass-gate";
import { t } from "@shared/i18n";
import { ThemeController } from "@shared/theme-host";
import { twSheet } from "@shared/tw";
import type { HomeAssistant, LovelaceCardEditor } from "@/types/home-assistant";

import { daysBetween } from "./bank-format";
import { bankSensors } from "./finance/bank-sensors";
import { readDayBudget } from "./finance/day-budget";
import { ago, longDay } from "./finance/format";
import { choiceProblem, GRID_OPTIONS } from "./finance/grid";
import { releasePage, spacePage } from "./finance/page-spacing";
import { readSavings } from "./finance/savings";

const PAGES = ["today", "plan", "past", "accounts"] as const;

export interface FinanceTitleConfig {
  type: string;
  page: (typeof PAGES)[number];
}

const DAY_BUDGET = "sensor.household_day_budget";
const SAVINGS = "sensor.household_savings";

const SCHEMA = [
  {
    name: "page",
    required: true,
    selector: { select: { options: [...PAGES], mode: "dropdown" } },
  },
];

/** The heading of a finance page. */
@customElement("fibbers-finance-title")
export class FibbersFinanceTitle extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private _config?: FinanceTitleConfig;

  /** The page it spaced, to undo the same. */
  private _spaced?: FinanceTitleConfig["page"];

  _theme = new ThemeController(this);

  static styles = [
    twSheet,
    css`
      :host {
        --spacing: 4px;
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    this._spaced = this._config?.page;
    spacePage(this._spaced);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    releasePage(this._spaced);
  }

  static getStubConfig(): FinanceTitleConfig {
    return { type: "custom:fibbers-finance-title", page: "today" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  setConfig(config: FinanceTitleConfig): void {
    const problem = config?.page
      ? choiceProblem("page", config.page, PAGES)
      : "page is required";
    if (problem) throw new Error(`fibbers-finance-title: ${problem}`);
    this._config = config;
    // The editor changes the page of a title that is there already.
    if (!this.isConnected || this._spaced === config.page) return;
    spacePage(config.page);
    releasePage(this._spaced);
    this._spaced = config.page;
  }

  /** Re-render when a sensor behind the fact changes. */
  protected shouldUpdate(changed: Map<PropertyKey, unknown>): boolean {
    return hassChanged(changed, this.hass, [
      DAY_BUDGET,
      SAVINGS,
      ...bankSensors(this.hass, "last_sync"),
    ]);
  }

  getGridOptions(): typeof GRID_OPTIONS {
    return GRID_OPTIONS;
  }

  getCardSize(): number {
    return 1;
  }

  private _today(): string | undefined {
    const st = this.hass?.states[DAY_BUDGET];
    return st && readDayBudget(st.attributes)?.today.date;
  }

  // The bridge's own day, so the page agrees with its cards.
  private _fact(): string {
    const hl = this.hass;
    const today = this._today();
    switch (this._config?.page) {
      case "today":
        return today ? longDay(hl, today) : "";
      case "plan": {
        const st = hl?.states[SAVINGS];
        const goal = st && readSavings(st.state, st.attributes)?.goal;
        return today && goal
          ? t(hl, "money.page.plan", { count: daysBetween(today, goal.date) })
          : "";
      }
      case "accounts": {
        const read = bankSensors(hl, "last_sync")
          .map((id) => hl?.states[id]?.state ?? "")
          .filter((s) => Number.isFinite(Date.parse(s)))
          .sort((a, b) => Date.parse(b) - Date.parse(a));
        return read.length
          ? t(hl, "money.page.accounts", { ago: ago(hl, read[0]) })
          : "";
      }
      default:
        return "";
    }
  }

  render(): TemplateResult | typeof nothing {
    if (!this._config) return nothing;
    const fact = this._fact();
    return html`<div class="flex items-baseline justify-between gap-x-4 px-1">
      <h1
        class="m-0 text-[24px] font-bold leading-tight tracking-[-0.02em] text-ink"
      >
        ${t(this.hass, `money.page.title.${this._config.page}`)}
      </h1>
      ${fact ? html`<p class="m-0 text-[14px] text-ink2">${fact}</p>` : nothing}
    </div>`;
  }
}
