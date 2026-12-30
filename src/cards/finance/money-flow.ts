/* "Where does the money go until payday?" What the bills still need, what goes to
 * savings and what is free to spend, as one bar and three rows that open what is behind
 * them: the day budget sensor's `period_flow`. While no income is known, only the bills
 * and, from `sensor.household_savings`, what the goal asks per payday. */
import { html, type TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { dots, type Fill } from "@/foundation/bars";
import { cx, pressable } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  readDayBudget,
  type DayBudget,
  type PeriodFlow,
} from "./lib/day-budget";
import { openFinanceDialog } from "./lib/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { date, euros } from "./lib/format";
import { sensorProblem } from "./lib/grid";
import { cardTitle } from "./lib/parts";
import { readSavings } from "./lib/savings";
import { billsWindow, saveAmountWindow, whyWindow } from "./lib/windows";
import { DAY_BUDGET } from "./lib/period-names";

interface MoneyFlowConfig extends FinanceCardConfig {
  /** The savings sensor (default sensor.household_savings). */
  savings_entity?: string;
}

const SCHEMA = [
  { name: "entity", selector: { entity: { domain: "sensor" } } },
  { name: "savings_entity", selector: { entity: { domain: "sensor" } } },
];

/** One of the three parts the money goes to. */
interface Part {
  label: string;
  hint: string;
  amount: number;
  fill: Fill;
  open?: () => void;
}

@registerCard(
  "fibbers-money-flow",
  "Fibbers Money Flow",
  "What is available until payday: for the bills, for savings and free to spend. Needs Fibbers Bridge.",
  { docs: "cards-finance-money-flow", preview: false },
)
export class FibbersMoneyFlow extends FinanceCard<MoneyFlowConfig> {
  protected readonly grid = { rows: 4 };

  protected readonly defaultEntity = DAY_BUDGET;

  protected readonly surfaceClass = "";

  static getStubConfig(): MoneyFlowConfig {
    return { type: "custom:fibbers-money-flow" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** Both sensors, when set, must be sensors. */
  protected configProblem(config: MoneyFlowConfig): string | null {
    return super.configProblem(config) ?? sensorProblem(config.savings_entity);
  }

  private _savingsId(): string {
    return this.config.savings_entity || "sensor.household_savings";
  }

  protected watched(): string[] {
    return [...super.watched(), this._savingsId()];
  }

  /** Until when, how much there is, and where it goes. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m?.billTotals) return this.empty(t(hl, "money.flow.empty"));
      const { flow } = m;
      const until = flow?.until ?? m.nextIncome?.date;
      const parts = flow ? this._parts(m, flow) : this._known(m);
      const total = parts.reduce((sum, p) => sum + p.amount, 0);
      return html`${cardTitle(
          until ? t(hl, "money.flow.title", { date: date(hl, until) }) : "",
          flow ? t(hl, "money.flow.total", { amount: euros(hl, total) }) : "",
        )}
        ${
          flow
            ? html`<div
                class="mt-3"
                role="img"
                aria-label=${parts
                  .map((p) => `${p.label} ${euros(hl, p.amount)}`)
                  .join(", ")}
              >
                ${dots(parts.map((p) => ({ share: p.amount, fill: p.fill })))}
              </div>`
            : ""
        }
        <ul
          class="m-0 mt-3 grid list-none grid-cols-1 p-0 @[800px]:mt-4 @[800px]:grid-cols-3 @[800px]:gap-6"
        >
          ${parts.map((p) => this._row(p))}
        </ul>`;
    });
  }

  private _bills(m: DayBudget, amount: number): Part {
    const hl = this.hass;
    return {
      label: t(hl, "money.flow.bills"),
      hint: t(hl, "money.flow.bills_hint"),
      amount,
      fill: "bar",
      open: () =>
        openFinanceDialog(this, "bills", billsWindow(hl, m, this.entityId())),
    };
  }

  private _parts(m: DayBudget, flow: PeriodFlow): Part[] {
    const hl = this.hass;
    return [
      this._bills(m, flow.bills),
      {
        label: t(hl, "money.flow.savings"),
        hint: t(hl, "money.flow.savings_left"),
        amount: flow.toSavings,
        fill: "ink",
        open: m.saving
          ? () =>
              openFinanceDialog(
                this,
                "save-amount",
                saveAmountWindow(hl, m, this.entityId()),
              )
          : undefined,
      },
      {
        label: t(hl, "money.flow.free"),
        hint: t(hl, "money.flow.free_hint", { count: flow.days }),
        amount: flow.free,
        fill: flow.free < 0 ? "orange" : "mint",
        open: () =>
          openFinanceDialog(this, "why", whyWindow(hl, m, this.entityId())),
      },
    ];
  }

  /** What there is to say while no income is known. */
  private _known(m: DayBudget): Part[] {
    const hl = this.hass;
    const bills = this._bills(m, m.billTotals?.toKeep ?? 0);
    const st = hl?.states[this._savingsId()];
    const goal = st && readSavings(st.state, st.attributes)?.goal;
    if (!goal) return [bills];
    return [
      bills,
      {
        label: t(hl, "money.flow.savings"),
        hint: t(hl, "money.flow.savings_hint"),
        amount: goal.neededPerPayday,
        fill: "ink",
      },
    ];
  }

  private _row({ label, hint, amount, fill, open }: Part): TemplateResult {
    const cls =
      "flex min-h-[var(--fib-hit)] w-full items-center gap-3 border-0 bg-transparent px-0 py-3 text-left text-ink @[800px]:py-0";
    const inner = html`<span
        class="size-3 shrink-0"
        style="background: var(--color-${fill})"
        aria-hidden="true"
      ></span>
      <span class="min-w-0 flex-1">
        <span class="block text-[15px] font-semibold">${label}</span>
        <span class="block text-[13px] text-muted">${hint}</span>
      </span>
      <span
        class="${cx(
          "shrink-0 font-number text-[22px] tabular-nums @[800px]:text-[28px]",
          amount < 0 && "text-orange",
        )}"
        >${euros(this.hass, amount)}</span
      >`;
    return html`<li
      class="border-b border-line last:border-b-0 @[800px]:border-b-0"
    >
      ${
        open
          ? html`<button
              type="button"
              class="${cx(cls, pressable({ hover: "bright" }))}"
              @click=${open}
            >
              ${inner}
            </button>`
          : html`<div class="${cls}">${inner}</div>`
      }
    </li>`;
  }
}
