/* "How far are the savings?" From `sensor.household_savings`: what is saved towards the goal and
 * whether the pace gets there. With `variant: home` a tile for the home page: the goal under its own
 * name, which opens its window, and what is left of today's budget. */
import { html, type TemplateResult } from "lit";

import { dotBar } from "@/foundation/bars";
import { arrow } from "@/foundation/row";
import { missing } from "@/foundation/status";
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
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { euros } from "./lib/format";
import { choiceProblem, sensorProblem, type GridSize } from "./lib/grid";
import { pill, type Tone } from "./lib/parts";
import {
  goalPercent,
  readSavings,
  savingsDialog,
  type Goal,
  type Outlook,
} from "./lib/savings";

const VARIANTS = ["home"] as const;

interface GoalConfig extends FinanceCardConfig, HouseConfig {
  /** `home` for the home page. */
  variant?: (typeof VARIANTS)[number];
  /** Where it leads, usually the Plan page. Without it, what went in and out. */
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
  almost: "plain",
  behind: "over",
};

@registerCard(
  "fibbers-goal",
  "Fibbers Goal",
  "What is saved, the goal, and whether the current pace gets there. Needs Fibbers Bridge.",
  { docs: "cards-finance-goal", preview: false },
)
export class FibbersGoal extends FinanceCard<GoalConfig> {
  protected get grid(): GridSize {
    return { rows: this._home() ? 3 : 2 };
  }

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): GoalConfig {
    return { type: "custom:fibbers-goal" };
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
      return this._row(s.balance, s.goal);
    });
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
          class="${glyph} text-muted"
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
      class="h-full rounded-box border border-card bg-card px-4 py-1.5 text-ink"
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
              class="${glyph} text-muted"
              icon="solar:home-smile-bold-duotone"
            ></fib-icon
            ><span class="min-w-0 [overflow-wrap:anywhere]"
              >${this.config.name || t(hl, "money.goal.title")}</span
            ></span
          >
          <span class="ml-auto flex items-center gap-2"
            ><span class="tabular-nums"
              ><b class="text-heading text-ink"
                >${
                  amounts
                    ? euros(hl, balance)
                    : `${goalPercent(balance, goal.amount)}%`
                }</b
              >
              ${
                amounts
                  ? html`<span class="whitespace-nowrap text-small text-muted"
                      >${this._of(goal)}</span
                    >`
                  : ""
              }</span
            >${arrow}</span
          >
        </span>
        ${dotBar(goal.progressPct / 100, "ink")}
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

  private _row(balance: number, goal: Goal): TemplateResult {
    const hl = this.hass;
    const action = this.config.tap_action;
    const open = (): void => {
      if (action) runAction(action, hl, this);
      else
        openFinanceDialog(this, "savings", savingsDialog(hl, this.entityId()));
    };
    return html`<button
      type="button"
      class="${cx(
        "grid min-h-[var(--fib-hit)] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-0 bg-transparent p-0 text-left text-ink @[900px]:grid-cols-[auto_minmax(0,1fr)_auto_auto] @[900px]:gap-x-6",
        pressable({ hover: "bright" }),
      )}"
      @click=${open}
    >
      <span class="text-[15px] font-semibold"
        >${t(hl, "money.goal.title")}
        <b class="ml-1 text-[20px] font-black tabular-nums text-ink"
          >${euros(hl, balance)}</b
        >
        <span class="whitespace-nowrap font-normal text-muted"
          >${this._of(goal)}</span
        ></span
      >
      <span class="order-3 col-span-2 @[900px]:order-none @[900px]:col-span-1"
        >${dotBar(goal.progressPct / 100, "ink")}</span
      >
      ${this._pill(goal)}
      <span class="hidden @[900px]:col-start-4 @[900px]:block">${arrow}</span>
    </button>`;
  }
}
