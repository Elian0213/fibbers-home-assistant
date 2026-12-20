/* ================================================================== *
 * fibbers-finance — the finance page as one card: the overview, savings goal,
 * forecast, budget, groceries, savings account, agreements and the expense
 * button, laid out in one column on a phone and two from 700px. One config
 * feeds every card (entity overrides, categories, agreements), so a page is
 * `type: custom:fibbers-finance` and nothing else.
 *
 * With fibbers-bridge's bank API the page switches to the bank layout: the day
 * budget, money health and accounts on the left, the savings target and
 * breakdowns on the right (from 1000px), the period table across both.
 * ================================================================== */
import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { ChildCards } from "@shared/child-cards";
import { twSheet } from "@shared/tw";
import { ThemeController } from "@shared/theme-host";
import type {
  HomeAssistant,
  LovelaceCard,
  LovelaceCardEditor,
} from "@/types/home-assistant";

import "../cards/money/accounts";
import "../cards/money/agreements";
import "../cards/money/bank-breakdown";
import "../cards/money/bank-periods";
import "../cards/money/budget";
import "../cards/money/day-budget";
import "../cards/money/expense";
import "../cards/money/groceries";
import "../cards/money/money-health";
import "../cards/money/overview";
import "../cards/money/savings-account";
import "../cards/money/savings-forecast";
import "../cards/money/savings-goal";
import "../cards/money/savings-target";
import { hasBankApi } from "../cards/money/bank-api";
import { QUERY_KEYS } from "../cards/money/bank-breakdown-query";
import type { AgreementsConfig } from "../cards/money/agreements";
import type { BudgetConfig } from "../cards/money/budget";
import type { GroceriesConfig } from "../cards/money/groceries";
import { FINANCE_SCHEMA } from "../cards/money/model";
import type { SavingsAccountConfig } from "../cards/money/savings-account";

export type FinancePageConfig = Partial<AgreementsConfig> &
  BudgetConfig &
  GroceriesConfig &
  SavingsAccountConfig;

type Side = "a" | "b" | "full";
interface Slot {
  tag: string;
  side: Side;
  /** On a phone this card moves below the others (after the breakdowns). */
  late?: boolean;
  config?: Record<string, unknown>;
}

// Left column, then right column on a wide screen; this order on a phone.
const LAYOUT: Slot[] = [
  { tag: "fibbers-finance-overview", side: "a" },
  { tag: "fibbers-expense", side: "a" },
  { tag: "fibbers-savings-goal", side: "a" },
  { tag: "fibbers-budget", side: "a" },
  { tag: "fibbers-groceries", side: "b" },
  { tag: "fibbers-savings-forecast", side: "b" },
  { tag: "fibbers-savings-account", side: "b" },
  { tag: "fibbers-agreements", side: "b" },
];

// With the bank API: the summary left, the detail right, history across.
const BANK_LAYOUT: Slot[] = [
  { tag: "fibbers-day-budget", side: "a" },
  { tag: "fibbers-money-health", side: "a" },
  { tag: "fibbers-expense", side: "a" },
  {
    tag: "fibbers-accounts",
    side: "a",
    late: true,
    config: { limit: 8, show_accounts: true, show_transactions: true },
  },
  { tag: "fibbers-savings-target", side: "b", config: { variant: "full" } },
  {
    tag: "fibbers-bank-breakdown",
    side: "b",
    config: { preset: "deze_periode", compare: "split" },
  },
  {
    tag: "fibbers-bank-breakdown",
    side: "b",
    config: { preset: "boodschappen_per_winkel", range: { period: -1 } },
  },
  {
    tag: "fibbers-bank-breakdown",
    side: "b",
    config: { preset: "zonder_categorie" },
  },
  { tag: "fibbers-bank-periods", side: "full", config: { count: 6 } },
  { tag: "fibbers-savings-forecast", side: "full" },
  { tag: "fibbers-agreements", side: "full" },
];

/**
 * The page config a child gets. A breakdown reads `categories`, `limit`, … as
 * query filters, so the page's own keys of that name (the flexible categories)
 * must not reach it.
 */
function shared(tag: string, config: FinancePageConfig): object {
  if (tag !== "fibbers-bank-breakdown") return config;
  const out: Record<string, unknown> = { ...config };
  QUERY_KEYS.forEach((k) => delete out[k]);
  return out;
}

/** The finance page: every finance card laid out from one config. */
@customElement("fibbers-finance")
export class FibbersFinance extends LitElement implements LovelaceCard {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private _config?: FinancePageConfig;

  _theme = new ThemeController(this);

  // The layout slots of the children, index for index.
  private _slots: Slot[] = [];

  private _children = new ChildCards(() => this.requestUpdate());

  // Which layout the children were built for; the bank API shows up with hass.
  private _bank?: boolean;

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
        .cols:not(.bank) {
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        }
      }
      /* Phone and tablet: one column in slot order, late cards at the end. */
      .cols.bank > .col {
        display: contents;
      }
      .late {
        order: 1;
      }
      @container (min-width: 1000px) {
        .cols.bank > .col {
          display: grid;
        }
        .late {
          order: 0;
        }
        .cols.bank {
          grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
          column-gap: 24px;
        }
        .full {
          grid-column: 1 / -1;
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
    this._build(this._bank ?? false);
  }

  private _build(bank: boolean): void {
    const config = this._config;
    if (!config) return;
    this._bank = bank;
    this._slots = (bank ? BANK_LAYOUT : LAYOUT).filter(
      ({ tag }) => tag !== "fibbers-agreements" || Array.isArray(config.rows),
    );
    this._children.build(
      this._slots.map(({ tag, config: own }) => ({
        ...shared(tag, config),
        ...own,
        type: `custom:${tag}`,
      })),
    );
  }

  protected willUpdate(changed: PropertyValues): void {
    if (changed.has("hass") && hasBankApi(this.hass) !== this._bank) {
      this._build(hasBankApi(this.hass));
    }
  }

  protected updated(changed: PropertyValues): void {
    if (!changed.has("hass") && !changed.has("_config")) return;
    this._children.hass = this.hass;
  }

  render() {
    if (!this._config) return html``;
    const col = (side: Side) =>
      this._children.cards.filter((el, i) => {
        el.classList.toggle("late", !!this._slots[i].late);
        return this._slots[i].side === side;
      });
    return html`<div class="cols ${this._bank ? "bank" : ""}">
      <div class="col">${col("a")}</div>
      <div class="col">${col("b")}</div>
      ${this._bank ? html`<div class="col full">${col("full")}</div>` : ""}
    </div>`;
  }

  getCardSize(): number {
    return 20;
  }

  getGridOptions(): { columns: string; rows: string } {
    return { columns: "full", rows: "auto" };
  }
}
