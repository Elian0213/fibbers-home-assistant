/* ================================================================== *
 * fibbers-goal — "Are we on track for the goal?" From
 * `sensor.household_savings`: what is saved towards the goal and, from the
 * bridge's outlook, whether the pace since payday gets there. The full
 * variant heads the Plan page and opens what went in and out; the compact
 * one is one row on the Today page that can lead to the Plan page through
 * `tap_action`.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { openFinanceDialog } from "./finance/dialog-body";
import { bar } from "./finance/figures";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { euros, fullDate, signedEuros } from "./finance/format";
import { choiceProblem, type GridSize } from "./finance/grid";
import { icon } from "./finance/icons";
import { cardTitle, pill, TONE, type Tone } from "./finance/parts";
import {
  readSavings,
  savingsDialog,
  type Goal,
  type Outlook,
} from "./finance/savings";

const VARIANTS = ["compact", "full"] as const;

export interface GoalConfig extends FinanceCardConfig {
  /** `full` (default) for the Plan page, `compact` for Today. */
  variant?: (typeof VARIANTS)[number];
  /** Where the compact row leads, usually the Plan page. */
  tap_action?: ActionConfig;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  {
    name: "variant",
    selector: { select: { options: [...VARIANTS], mode: "dropdown" } },
  },
  { name: "tap_action", selector: { ui_action: {} } },
];

const STATUS_TONE: Record<Outlook["status"], Tone> = {
  on_track: "good",
  almost: "reserved",
  behind: "over",
};

/** The savings goal and whether the current pace reaches it. */
@customElement("fibbers-goal")
export class FibbersGoal extends FinanceCard<GoalConfig> {
  /** The compact row is lower. */
  protected get grid(): GridSize {
    return { rows: this._compact() ? 2 : 4 };
  }

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): GoalConfig {
    return { type: "custom:fibbers-goal", variant: "compact" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** A sensor, and a variant this card knows. */
  protected configProblem(config: GoalConfig): string | null {
    return (
      super.configProblem(config) ??
      choiceProblem("variant", config.variant, VARIANTS)
    );
  }

  /** What is saved, of how much, and how it is going. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const s = readSavings(st.state, st.attributes);
      if (!s?.goal) return this.empty(t(this.hass, "money.goal.no_goal"));
      return this._compact()
        ? this._compactView(s.balance, s.goal)
        : this._fullView(s.balance, s.goal);
    });
  }

  private _compact(): boolean {
    return this.config?.variant === "compact";
  }

  /** How it is going; nothing from a bridge without an outlook. */
  private _pill({ outlook }: Goal): TemplateResult | "" {
    return outlook
      ? pill(
          t(this.hass, `money.goal.${outlook.status}`),
          STATUS_TONE[outlook.status],
        )
      : "";
  }

  private _of(goal: Goal): string {
    return t(this.hass, "money.goal.of", {
      goal: euros(this.hass, goal.amount),
    });
  }

  private _compactView(balance: number, goal: Goal): TemplateResult {
    const hl = this.hass;
    const action = this.config.tap_action;
    const cls =
      "grid min-h-[var(--fib-hit)] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-0 bg-transparent p-0 text-left text-ink @[900px]:grid-cols-[auto_minmax(0,1fr)_auto_auto] @[900px]:gap-x-6";
    const inner = html`<span class="text-[15px] font-semibold"
        >${t(hl, "money.goal.title")}
        <b class="ml-1 text-[20px] tabular-nums text-blue"
          >${euros(hl, balance)}</b
        >
        <span class="whitespace-nowrap font-normal text-ink2"
          >${this._of(goal)}</span
        ></span
      >
      ${bar(
        goal.progressPct / 100,
        TONE.savings.fill,
        "order-3 col-span-2 h-3 @[900px]:order-none @[900px]:col-span-1",
      )}
      ${this._pill(goal)}`;
    if (!action) return html`<div class="${cls}">${inner}</div>`;
    return html`<button
      type="button"
      class="${cx(cls, pressable({ hover: "bright" }))}"
      @click=${() => runAction(action, hl, this)}
    >
      ${inner}
      <span class="hidden @[900px]:block"
        >${icon("open", { cls: "text-ink2" })}</span
      >
    </button>`;
  }

  private _fullView(balance: number, goal: Goal): TemplateResult {
    const hl = this.hass;
    return html`${cardTitle(t(hl, "money.goal.title"), this._pill(goal))}
      <button
        type="button"
        class="${cx(
          "flex min-h-[var(--fib-hit)] w-full flex-wrap items-center gap-x-2 border-0 bg-transparent p-0 text-left",
          pressable({ hover: "bright" }),
        )}"
        @click=${() =>
          openFinanceDialog(
            this,
            "savings",
            savingsDialog(hl, this.entityId()),
          )}
      >
        <span
          class="text-[52px] font-bold leading-none tracking-[-0.03em] tabular-nums text-blue"
          >${euros(hl, balance)}</span
        >
        <span class="flex-1 text-[16px] text-ink2">${this._of(goal)}</span>
        <span class="sr-only">${t(hl, "money.moves.title")}</span>
        ${icon("open", { size: 24, cls: "text-ink2" })}
      </button>
      <div
        class="h-3 overflow-hidden rounded-full bg-track"
        role="meter"
        aria-label=${t(hl, "money.goal.meter")}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow=${Math.round(goal.progressPct)}
      >
        <div
          class="${cx("h-full rounded-full", TONE.savings.fill)}"
          style="width: ${goal.progressPct}%"
        ></div>
      </div>
      <p
        class="m-0 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[14px] text-ink2"
      >
        ${goal.outlook ? this._outlook(goal.outlook) : ""}
        <span>${fullDate(hl, goal.date)}</span>
      </p>`;
  }

  /** Where the pace so far ends, and what a day may cost at most. */
  private _outlook({ pace, maxPerDay }: Outlook): TemplateResult {
    const hl = this.hass;
    return html`${
        pace
          ? html`<span class="w-full"
              >${`${t(hl, `money.goal.pace.${pace.since}`)}:`}
              <b class="tabular-nums text-ink">${euros(hl, pace.projected)}</b>
              <span
                class="${cx(
                  "whitespace-nowrap font-semibold tabular-nums",
                  TONE[pace.difference < 0 ? "reserved" : "good"].text,
                )}"
                >${signedEuros(hl, pace.difference)}</span
              ></span
            >`
          : ""
      }<span
        >${t(hl, "money.goal.max", { amount: euros(hl, maxPerDay) })}</span
      >`;
  }
}
