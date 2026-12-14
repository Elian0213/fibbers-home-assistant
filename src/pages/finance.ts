/* ================================================================== *
 * fibbers-finance — the finance page as one card: the overview, savings goal,
 * forecast, budget, groceries, savings account, agreements and the expense
 * button, laid out in one column on a phone and two from 700px. One config
 * feeds every card (entity overrides, categories, agreements), so a page is
 * `type: custom:fibbers-finance` and nothing else.
 * ================================================================== */
import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import "../cards/money/agreements";
import "../cards/money/budget";
import "../cards/money/expense";
import "../cards/money/groceries";
import "../cards/money/overview";
import "../cards/money/savings-account";
import "../cards/money/savings-forecast";
import "../cards/money/savings-goal";
import type { AgreementsConfig } from "../cards/money/agreements";
import type { BudgetConfig } from "../cards/money/budget";
import type { GroceriesConfig } from "../cards/money/groceries";
import { FINANCE_SCHEMA } from "../cards/money/model";
import type { SavingsAccountConfig } from "../cards/money/savings-account";

export type FinancePageConfig = Partial<AgreementsConfig> &
  BudgetConfig &
  GroceriesConfig &
  SavingsAccountConfig;

// Left column, then right column on a wide screen; this order on a phone.
const LAYOUT: { tag: string; side: "a" | "b" }[] = [
  { tag: "fibbers-finance-overview", side: "a" },
  { tag: "fibbers-expense", side: "a" },
  { tag: "fibbers-savings-goal", side: "a" },
  { tag: "fibbers-budget", side: "a" },
  { tag: "fibbers-groceries", side: "b" },
  { tag: "fibbers-savings-forecast", side: "b" },
  { tag: "fibbers-savings-account", side: "b" },
  { tag: "fibbers-agreements", side: "b" },
];

type Child = HTMLElement & {
  hass?: HomeAssistant;
  setConfig(c: object): void;
};

/** The finance page: every finance card laid out from one config. */
@customElement("fibbers-finance")
export class FibbersFinance extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private _config?: FinancePageConfig;

  _theme = new ThemeController(this);

  private _children: { side: "a" | "b"; el: Child }[] = [];

  static styles = [
    twSheet,
    css`
      :host {
        display: block;
        container-type: inline-size;
      }
      .cols {
        display: grid;
        gap: 12px;
      }
      .col {
        display: grid;
        gap: 12px;
        align-content: start;
        min-width: 0;
      }
      @container (min-width: 700px) {
        .cols {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        }
      }
    `,
  ];

  static getStubConfig(): FinancePageConfig {
    return { type: "custom:fibbers-finance" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor([
      { name: "agreements", selector: { object: {} } },
      { name: "rows", selector: { object: {} } },
      { name: "account_entity", selector: { entity: { domain: "sensor" } } },
      { name: "streak_entity", selector: { entity: { domain: "sensor" } } },
      ...FINANCE_SCHEMA,
    ]);
  }

  setConfig(config: FinancePageConfig): void {
    if (!config) throw new Error("fibbers-finance: config required");
    this._config = config;
    const shared = { ...config };
    this._children = LAYOUT.filter(
      ({ tag }) => tag !== "fibbers-agreements" || Array.isArray(config.rows),
    ).map(({ tag, side }) => {
      const el = document.createElement(tag) as Child;
      el.setConfig({ ...shared, type: `custom:${tag}` });
      return { side, el };
    });
  }

  protected updated(changed: PropertyValues): void {
    if (!changed.has("hass") && !changed.has("_config")) return;
    for (const { el } of this._children) el.hass = this.hass;
  }

  render() {
    if (!this._config) return html``;
    const col = (side: "a" | "b") =>
      this._children.filter((c) => c.side === side).map((c) => c.el);
    return html`<div class="cols">
      <div class="col">${col("a")}</div>
      <div class="col">${col("b")}</div>
    </div>`;
  }

  getCardSize(): number {
    return 20;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
