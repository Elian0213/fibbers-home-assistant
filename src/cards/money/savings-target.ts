/* ================================================================== *
 * fibbers-savings-target — the savings goal as fibbers-bridge computes it
 * (`bank_budget`): balance against the goal with a thin bar, what is needed
 * per payday, where the current pace ends and the difference. A what-if
 * control asks the bridge what other daily amounts would lead to (all of
 * them in one call, `per_day`), and wide cards add a needed-vs-pace chart.
 * `variant: compact` keeps just the numbers.
 *
 * The element is wiring only; templates in savings-target-views.ts, maths
 * in savings-target-math.ts.
 * ================================================================== */
import { css, html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { BankQuery, type BankBudgetRequest } from "./bank-api";
import { BankCard, type BankCardConfig } from "./bank-card";
import { longDate } from "./bank-format";
import { bankNotice, queryNotice } from "./bank-views";
import { heading, MoneyCard } from "./money-card";
import { goalChart, pickWhatIf, whatIfFor } from "./savings-target-math";
import {
  goalChartView,
  goalHero,
  goalRows,
  whatIfSection,
} from "./savings-target-views";
import { bridgeToday } from "./wallet-math";
import { whatIfChoices } from "./whatif";

export interface SavingsTargetConfig extends BankCardConfig {
  variant?: "full" | "compact";
  title?: string;
  icon?: string;
  /** Override the bridge's goal amount (euros) and date ("YYYY-MM-DD"). */
  goal_amount?: number;
  goal_date?: string;
}

const SCHEMA = [
  {
    name: "variant",
    selector: {
      select: {
        options: [
          { value: "full", label: "Full" },
          { value: "compact", label: "Compact" },
        ],
      },
    },
  },
  { name: "title", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    name: "goal_amount",
    selector: { number: { min: 0, step: 50, mode: "box" } },
  },
  { name: "goal_date", selector: { date: {} } },
  {
    type: "expandable",
    name: "",
    title: "Bank",
    schema: [
      { name: "bank", selector: { text: {} } },
      { name: "entry_id", selector: { text: {} } },
    ],
  },
];

/** The savings goal from fibbers-bridge, with what-ifs and a chart. */
@customElement("fibbers-savings-target")
export class FibbersSavingsTarget extends BankCard<SavingsTargetConfig> {
  static getStubConfig(): SavingsTargetConfig {
    return { type: "custom:fibbers-savings-target" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  // The chart only shows when the card itself is wide.
  static styles = [
    ...MoneyCard.styles,
    css`
      .wide-only {
        display: none;
      }
      @container (min-width: 560px) {
        .wide-only {
          display: block;
        }
      }
    `,
  ];

  /** The what-if amount the user picked. */
  @state() private _picked?: number;

  // Re-reads its own result: once the goal is known, the what-if amounts go
  // along (a second call with `per_day`); the goal numbers stay meanwhile.
  private _budget = new BankQuery(
    this,
    () => ["bank_budget", this._request()],
    this.bankOpts(),
  );

  private _compact(): boolean {
    return this.config?.variant === "compact";
  }

  private _request(): BankBudgetRequest {
    const c = this.config;
    const req: BankBudgetRequest = { ...this.entry() };
    if (c?.goal_amount != null) req.goal_amount = Number(c.goal_amount);
    if (c?.goal_date) req.goal_date = c.goal_date;
    if (!this._compact()) {
      const choices = whatIfChoices(this._budget?.value?.goal ?? null);
      if (choices.length) req.per_day = choices.map((ch) => ch.value);
    }
    return req;
  }

  private _onPick = (value: number): void => {
    this._picked = value;
  };

  private _extras(): TemplateResult {
    const b = this._budget.value;
    const g = b?.goal;
    if (!b || !g || this._compact()) return html``;
    const hl = this.hass;
    const choices = whatIfChoices(g);
    const selected = pickWhatIf(choices, this._picked);
    const chart = goalChart(g, b.period.next_payday, bridgeToday(b.period));
    return html`${whatIfSection(hl, {
      goal: g,
      choices,
      selected,
      result: whatIfFor(b.what_if, selected),
      onSelect: this._onPick,
    })}
    ${
      chart
        ? html`<div class="wide-only">${goalChartView(hl, g, chart)}</div>`
        : ""
    }`;
  }

  /** Heading, then the goal numbers, or a notice while there is no goal. */
  protected content(): TemplateResult {
    const hl = this.hass;
    const c = this.config;
    const icon = c.icon || "solar:target-bold-duotone";
    const title = c.title || t(hl, "finance.goal.title");
    const notice = queryNotice(hl, this._budget);
    const g = this._budget.value?.goal;
    if (notice || !this._budget.value?.mode || !g)
      return html`${heading(icon, title)}
      ${notice ?? bankNotice(t(hl, "finance.goal.no_goal"))}`;
    return html`${heading(icon, `${title} · ${longDate(hl, g.goal_date)}`)}
    ${goalHero(hl, g)} ${goalRows(hl, g)} ${this._extras()}`;
  }

  getGridOptions(): { columns: string | number; rows: string } {
    return this.config?.variant === "compact"
      ? { columns: 6, rows: "auto" }
      : { columns: "full", rows: "auto" };
  }
}
