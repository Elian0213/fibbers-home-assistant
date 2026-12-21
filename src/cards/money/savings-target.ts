/* ================================================================== *
 * fibbers-savings-target — the savings goal as fibbers-bridge computes it
 * (`bank_budget`): balance against the goal with a thin bar, what is needed
 * per payday, where the current pace ends and the difference. A what-if
 * control asks the bridge what other daily amounts would lead to (all of
 * them in one call, `per_day`), and wide cards add a needed-vs-pace chart.
 *
 * `variant: compact` is the dashboard tile: it reads the bridge's
 * `sensor.household_savings` instead (balance, goal and date, a bar, and
 * where the current pace ends with what is short), and runs `tap_action`,
 * e.g. to a view with the full card. `variant: explain` reads the same
 * sensor and shows how that pace and shortfall add up.
 *
 * The element is wiring only; templates in savings-target-views.ts, maths
 * in savings-target-math.ts.
 * ================================================================== */
import { css, html, type PropertyValues, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { runAction, type ActionConfig } from "@shared/actions";
import { hassChanged } from "@shared/hass-gate";
import { t } from "@shared/i18n";
import { cardShell } from "@shared/shells";
import { isUnavail } from "@shared/util";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { BankQuery, type BankBudgetRequest } from "./bank-api";
import { BankCard, type BankCardConfig } from "./bank-card";
import { bridgeToday, longDate } from "./bank-format";
import { bankNotice, queryNotice } from "./bank-views";
import { heading, MoneyCard } from "./money-card";
import { goalChart, pickWhatIf, whatIfFor } from "./savings-target-math";
import { isoDay } from "./model";
import { explainSavings, readSavings } from "./savings-model";
import {
  explainView,
  goalChartView,
  goalHero,
  goalRows,
  savingsTile,
  whatIfSection,
} from "./savings-target-views";
import { whatIfChoices } from "./whatif";

export interface SavingsTargetConfig extends BankCardConfig {
  variant?: "full" | "compact" | "explain";
  title?: string;
  icon?: string;
  /** Override the bridge's goal amount (euros) and date ("YYYY-MM-DD"). */
  goal_amount?: number;
  goal_date?: string;
  /** Compact/explain: the savings sensor, default `sensor.household_savings`. */
  entity?: string;
  /** Compact/explain: what a tap does, e.g. navigate to a savings view. */
  tap_action?: ActionConfig;
}

const SAVINGS_ENTITY = "sensor.household_savings";

const SCHEMA = [
  {
    name: "variant",
    selector: {
      select: {
        options: [
          { value: "full", label: "Full" },
          { value: "compact", label: "Compact" },
          { value: "explain", label: "Explain" },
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
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "tap_action", selector: { ui_action: {} } },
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
      .explain-tiles {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      @container (min-width: 560px) {
        .wide-only {
          display: block;
        }
        .explain-tiles {
          grid-template-columns: repeat(4, minmax(0, 1fr));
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
    () => (this._fromSensor() ? null : ["bank_budget", this._request()]),
    this.bankOpts(),
  );

  /** Compact and explain read the savings sensor instead of the bridge query. */
  private _fromSensor(): boolean {
    const v = this.config?.variant;
    return v === "compact" || v === "explain";
  }

  private _entity(): string {
    return this.config?.entity || SAVINGS_ENTITY;
  }

  /** The sensor variants re-render only for their sensor; the full card on every hass. */
  protected shouldUpdate(changed: PropertyValues): boolean {
    return (
      !this._fromSensor() || hassChanged(changed, this.hass, [this._entity()])
    );
  }

  private _request(): BankBudgetRequest {
    const c = this.config;
    const req: BankBudgetRequest = { ...this.entry() };
    if (c?.goal_amount != null) req.goal_amount = Number(c.goal_amount);
    if (c?.goal_date) req.goal_date = c.goal_date;
    const choices = whatIfChoices(this._budget?.value?.goal ?? null);
    if (choices.length) req.per_day = choices.map((ch) => ch.value);
    return req;
  }

  private _onPick = (value: number): void => {
    this._picked = value;
  };

  private _extras(): TemplateResult {
    const b = this._budget.value;
    const g = b?.goal;
    if (!b || !g) return html``;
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

  // The compact tile from the savings sensor; a notice while it is missing.
  private _tile(icon: string, title: string): TemplateResult {
    const hl = this.hass;
    const id = this._entity();
    const st = hl?.states[id];
    const s = st ? readSavings(st.state, st.attributes) : null;
    let body: TemplateResult;
    if (!st) body = bankNotice(t(hl, "money.missing", { entity: id }));
    else if (isUnavail(st)) body = bankNotice(t(hl, "common.not_available"));
    else if (!s?.goal) body = bankNotice(t(hl, "finance.goal.no_goal"));
    else if (this.config.variant === "explain") {
      const e = explainSavings(s, isoDay(new Date()));
      body = e ? explainView(hl, e) : savingsTile(hl, s);
    } else body = savingsTile(hl, s);
    return html`${heading(icon, title)} ${body}`;
  }

  /** Heading, then the goal numbers, or a notice while there is no goal. */
  protected content(): TemplateResult {
    const hl = this.hass;
    const c = this.config;
    const icon = c.icon || "solar:target-bold-duotone";
    const title = c.title || t(hl, "finance.goal.title");
    if (this._fromSensor()) return this._tile(icon, title);
    const notice = queryNotice(hl, this._budget);
    const g = this._budget.value?.goal;
    if (notice || !g)
      return html`${heading(icon, title)}
      ${notice ?? bankNotice(t(hl, "finance.goal.no_goal"))}`;
    return html`${heading(icon, `${title} · ${longDate(hl, g.goal_date)}`)}
    ${goalHero(hl, g)} ${goalRows(hl, g)} ${this._extras()}`;
  }

  private _tap = (): void => {
    runAction(this.config.tap_action, this.hass, this, this._entity());
  };

  render(): TemplateResult {
    if (!this.config || !this.hass) return html``;
    const tap = this._fromSensor() && this.config.tap_action;
    return cardShell(this.content(), {
      pad: "lg",
      cls: "grid gap-3.5",
      ...(tap && tap.action !== "none" ? { onTap: this._tap } : {}),
    });
  }
}
