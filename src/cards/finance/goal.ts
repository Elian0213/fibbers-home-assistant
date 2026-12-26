/* "Are we on track for the goal?" From `sensor.household_savings`: what is saved towards
 * the goal and, from the bridge's outlook, whether the pace since payday gets there. The
 * full variant heads the Plan page and opens what went in and out; the compact one is
 * one row on the Today page that can lead to the Plan page through `tap_action`. The
 * home one is a tile for the home page: the goal under its own name, which opens its
 * window, and what is left of today's budget. */
import { html, type TemplateResult } from "lit";

import { arrow } from "@/foundation/row";
import { missing } from "@/foundation/states";
import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { runAction, type ActionConfig } from "@shared/actions";
import { t } from "@shared/i18n";
import "@shared/icon";
import { navigate } from "@shared/util";
import { cx, pressable } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { houseWindow, type HouseConfig } from "./windows/house";
import { readDayBudget } from "./lib/day-budget";
import { openFinanceDialog } from "./lib/dialog-body";
import { bar } from "./lib/figures";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { euros, fullDate, signedEuros } from "./lib/format";
import { choiceProblem, sensorProblem, type GridSize } from "./lib/grid";
import { icon } from "./lib/icons";
import { cardTitle, pill, TONE, type Tone } from "./lib/parts";
import {
  readSavings,
  savingsDialog,
  type Goal,
  type Outlook,
} from "./lib/savings";

const VARIANTS = ["compact", "full", "home"] as const;

interface GoalConfig extends FinanceCardConfig, HouseConfig {
  /** `full` (default) for the Plan page, `compact` for Today, `home` for the home page. */
  variant?: (typeof VARIANTS)[number];
  /** Where the compact row leads, usually the Plan page. */
  tap_action?: ActionConfig;
  /** Where "Left today" of the home tile leads, usually the Today page. */
  today_path?: string;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  {
    name: "variant",
    selector: { select: { options: [...VARIANTS], mode: "dropdown" } },
  },
  { name: "tap_action", selector: { ui_action: {} } },
  { name: "name", selector: { text: {} } },
  { name: "budget", selector: { entity: { domain: "sensor" } } },
  { name: "amounts", selector: { boolean: {} } },
  { name: "today_path", selector: { text: {} } },
  { name: "plan_path", selector: { text: {} } },
];

const STATUS_TONE: Record<Outlook["status"], Tone> = {
  on_track: "good",
  almost: "reserved",
  behind: "over",
};

@registerCard(
  "fibbers-goal",
  "Fibbers Goal",
  "What is saved, the goal, and whether the current pace gets there. Needs Fibbers Bridge.",
  { docs: "cards-finance-goal", preview: false },
)
export class FibbersGoal extends FinanceCard<GoalConfig> {
  /** The compact row is lower. */
  protected get grid(): GridSize {
    if (this._home()) return { rows: 3 };
    return { rows: this._compact() ? 2 : 4 };
  }

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): GoalConfig {
    return { type: "custom:fibbers-goal", variant: "compact" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  protected configProblem(config: GoalConfig): string | null {
    return (
      super.configProblem(config) ??
      choiceProblem("variant", config.variant, VARIANTS) ??
      (sensorProblem(config.budget) && "budget must be a sensor")
    );
  }

  protected watched(): string[] {
    const { budget } = this.config ?? {};
    return [...super.watched(), ...(budget ? [budget] : [])];
  }

  /** The home tile has its own surface; the states keep the usual one. */
  render(): TemplateResult {
    const hl = this.hass;
    if (!this.config || !hl || !this._home()) return super.render();
    const id = this.entityId();
    const st = hl.states[id];
    if (!st) return missing(hl, id, "entity");
    const s = readSavings(st.state, st.attributes);
    return s?.goal ? this._homeView(s.balance, s.goal) : super.render();
  }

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

  private _home(): boolean {
    return this.config?.variant === "home";
  }

  /** What is left of today's budget; null when it isn't shown. */
  private _left(): number | null {
    const { budget, amounts } = this.config;
    const st = budget ? this.hass?.states[budget] : undefined;
    if (!st || amounts === false) return null;
    return readDayBudget(st.attributes)?.today.left ?? null;
  }

  private _homeView(balance: number, goal: Goal): TemplateResult {
    const hl = this.hass;
    const { amounts = true, today_path: path } = this.config;
    const left = this._left();
    const name = "flex min-w-0 items-center gap-2.5 text-body font-semibold";
    const glyph = "h-[22px] w-[22px] flex-none [--mdc-icon-size:22px]";
    const today = html`<span class="${name}"
        ><fib-icon
          class="${glyph} text-ink2"
          icon="solar:wallet-bold-duotone"
        ></fib-icon
        >${t(hl, "money.why.left")}</span
      >
      <span class="ml-auto flex items-center gap-2"
        ><span class="whitespace-nowrap text-heading font-bold tabular-nums"
          >${left == null ? "" : euros(hl, left)}</span
        >${path ? arrow : ""}</span
      >`;
    const row =
      "flex min-h-[52px] w-full flex-wrap items-center gap-x-2.5 border-0 bg-transparent p-0 text-left text-ink";
    return html`<div
      class="h-full rounded-[20px] border border-line bg-card px-4 py-1.5 text-ink"
    >
      <button
        type="button"
        class="${cx(
          "block w-full border-0 bg-transparent px-0 pb-4 pt-3 text-left text-ink",
          pressable({ hover: "bright" }),
        )}"
        @click=${() =>
          openFinanceDialog(this, "house", houseWindow(hl, this.config))}
      >
        <span
          class="mb-2.5 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1"
        >
          <span class="${name}"
            ><fib-icon
              class="${glyph} text-blue"
              icon="solar:home-smile-bold-duotone"
            ></fib-icon
            ><span class="min-w-0 [overflow-wrap:anywhere]"
              >${this.config.name || t(hl, "money.goal.title")}</span
            ></span
          >
          <span class="ml-auto flex items-center gap-2"
            ><span class="tabular-nums"
              ><b class="text-heading text-blue"
                >${
                  amounts
                    ? euros(hl, balance)
                    : `${Math.round(goal.progressPct)}%`
                }</b
              >
              ${
                amounts
                  ? html`<span class="whitespace-nowrap text-small text-ink2"
                      >${this._of(goal)}</span
                    >`
                  : ""
              }</span
            >${arrow}</span
          >
        </span>
        ${bar(goal.progressPct / 100, TONE.savings.fill, "h-3")}
      </button>
      ${
        left == null
          ? ""
          : html`<div class="border-t border-line">
              ${
                path
                  ? html`<button
                      type="button"
                      class="${cx(row, pressable({ hover: "bright" }))}"
                      @click=${() => navigate(path)}
                    >
                      ${today}
                    </button>`
                  : html`<div class="${row}">${today}</div>`
              }
            </div>`
      }
    </div>`;
  }

  /** How it is going. */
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
        <span class="flex-1 text-body text-ink2">${this._of(goal)}</span>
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
        class="m-0 flex flex-wrap justify-between gap-x-4 gap-y-1 text-small text-ink2"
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
