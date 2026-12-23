/* ================================================================== *
 * fibbers-savings-circle — the savings goal as a circle: what is saved and
 * a slice for each transfer until it is full, with the same transfers as a
 * list. The middle opens what went in and out, the next transfer the amount
 * to save this period.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, query, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx, pressable } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { readDayBudget } from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros, signedEuros } from "./finance/format";
import {
  milestone,
  slices,
  STAGES,
  type Slice,
  type SliceKind,
} from "./finance/goal-circle";
import { icon } from "./finance/icons";
import { actionButton, bigTitle } from "./finance/parts";
import { placeLabels, ring, type Stage } from "./finance/ring";
import { readSavings, savingsDialog, type Goal } from "./finance/savings";
import { saveAmountWindow } from "./finance/windows";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** The sensor that knows whether this period's amount can be chosen. */
const DAY_BUDGET = "sensor.household_day_budget";

// More dates than this around the circle are hard to read, and more rows
// than this on a phone wait behind a button.
const MOST = 8;

// The padding and the border of a narrow card.
const EDGES = 34;

const SAVED = "var(--color-blue)";
const REACHED = "var(--color-accent)";
const COLOR: Record<SliceKind, string> = {
  next: "var(--color-blueink)",
  later: "color-mix(in srgb, var(--color-blue) 70%, var(--color-card))",
  reaches: REACHED,
};

/** The goal, how full it is and every transfer that fills it. */
@customElement("fibbers-savings-circle")
export class FibbersSavingsCircle extends FinanceCard {
  protected readonly grid = { rows: 10 };

  protected readonly defaultEntity = "sensor.household_savings";

  protected readonly surfaceClass =
    "grid grid-cols-1 content-start gap-3.5 @[900px]:grid-cols-[480px_minmax(0,1fr)] @[900px]:gap-x-12 @[900px]:gap-y-3";

  @state() private _all = false;

  @state() private _stage: Stage = STAGES[1][1];

  @query("ol") private _list?: HTMLOListElement;

  private _resized = new ResizeObserver(([entry]) => {
    const { width } = entry.contentRect;
    const found = STAGES.find(([from]) => width >= from);
    if (!width || !found) return;
    const [, stage] = found;
    const room = Math.min(stage.width, width - EDGES);
    if (room !== this._stage.width) this._stage = { ...stage, width: room };
  });

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-savings-circle" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._resized.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resized.disconnect();
  }

  /** The savings, and the day budget for the choice of this period. */
  protected watched(): string[] {
    return [...super.watched(), DAY_BUDGET];
  }

  /** The title, the circle and the transfers. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const s = readSavings(st.state, st.attributes);
      if (!s?.goal)
        return html`<div class="@[900px]:col-span-2">
          ${this.empty(t(hl, "money.goal.no_goal"))}
        </div>`;
      const { amount } = s.goal;
      const parts = slices(s.balance, amount, s.plan);
      const title = t(hl, `money.circle.${milestone(s.balance, amount)}`, {
        amount: euros(hl, amount - s.balance),
      });
      return html`<div class="@[900px]:col-start-2">${bigTitle(title)}</div>
        ${this._circle(s.balance, s.goal, parts)}
        ${
          parts.length
            ? html`<div class="@[900px]:col-start-2">${this._rows(parts)}</div>`
            : nothing
        }`;
    });
  }

  private _circle(balance: number, goal: Goal, parts: Slice[]): TemplateResult {
    const hl = this.hass;
    const stage = this._stage;
    const full = balance >= goal.amount;
    const saved = Math.min(1, Math.max(0, balance / goal.amount));
    const drawn = parts.filter((p) => p.to > p.from);
    const labels = placeLabels(
      drawn.map((p) => ({
        text: date(hl, p.move.date),
        at: (p.from + p.to) / 2,
      })),
      stage,
      MOST,
    );
    const hole = stage.size - 2 * stage.stroke - 8;
    return html`<div
      class="relative mx-auto shrink-0 @[900px]:col-start-1 @[900px]:row-span-2 @[900px]:row-start-1"
      style="width: ${stage.width}px; height: ${stage.height}px"
    >
      ${ring(
        [
          { from: 0, to: saved, color: full ? REACHED : SAVED },
          ...drawn.map((p) => ({ ...p, color: COLOR[p.kind] })),
        ],
        stage,
        "absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2",
      )}
      <div aria-hidden="true">
        ${labels.map(
          (l) =>
            html`<span
              class="absolute whitespace-nowrap text-center text-[14px] leading-[20px] text-ink"
              style="left: ${l.left}px; top: ${l.top}px; width: ${l.width}px"
              data-label
              >${l.text}</span
            >`,
        )}
      </div>
      <button
        type="button"
        class="${cx(
          "absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink",
          pressable({ hover: "bright" }),
        )}"
        style="width: ${hole}px; height: ${hole}px"
        @click=${() =>
          openFinanceDialog(
            this,
            "savings",
            savingsDialog(hl, this.entityId()),
          )}
      >
        <span
          class="text-[22px] font-bold leading-[1.1] tabular-nums @[358px]:text-[29px] @[900px]:text-[42px]"
          >${euros(hl, balance)}</span
        >
        <span class="text-[14px] text-ink2 @[900px]:text-[17px]"
          >${t(hl, "money.goal.of", { goal: euros(hl, goal.amount) })}</span
        >
        <span class="sr-only">, ${t(hl, "money.moves.title")}</span>
      </button>
    </div>`;
  }

  private _rows(parts: Slice[]): TemplateResult {
    const hl = this.hass;
    const budget = readDayBudget(hl?.states[DAY_BUDGET]?.attributes ?? {});
    const change = budget?.saving
      ? (): void =>
          openFinanceDialog(
            this,
            "save-amount",
            saveAmountWindow(hl, budget, DAY_BUDGET),
          )
      : null;
    return html`<ol
        class="m-0 list-none p-0 outline-none"
        tabindex="-1"
        aria-label=${t(hl, "money.circle.list")}
      >
        ${parts.map((p, i) => this._row(p, i, i ? null : change))}
      </ol>
      ${
        parts.length > MOST && !this._all
          ? html`<div class="pt-3 @[600px]:hidden">
              ${actionButton(
                t(hl, "money.transfers.show_all", { count: parts.length }),
                () => this._showAll(),
                "w-full",
              )}
            </div>`
          : nothing
      }`;
  }

  private _row(
    { move, kind }: Slice,
    i: number,
    change: (() => void) | null,
  ): TemplateResult {
    const hl = this.hass;
    const cls =
      "grid min-h-[46px] w-full grid-cols-[16px_58px_minmax(0,1fr)_auto_18px] items-center gap-2 @[358px]:gap-3 border-0 bg-transparent p-0 text-left text-[16px] tabular-nums";
    const inner = html`<span
        class="size-4 rounded-[5px]"
        style="background: ${COLOR[kind]}"
        aria-hidden="true"
      ></span>
      <span class="whitespace-nowrap text-ink2">${date(hl, move.date)}</span>
      <span class="whitespace-nowrap font-bold text-blueink"
        >${signedEuros(hl, move.amount)}</span
      >
      <span
        class="${cx(
          "font-bold",
          kind === "reaches"
            ? "text-[17px] text-accent @[358px]:text-[20px]"
            : "text-[17px] text-ink",
        )}"
        ><span class="sr-only">${t(hl, "money.transfers.after")} </span
        >${euros(hl, move.after)}</span
      >
      ${change ? icon("open", { cls: "text-ink2" }) : nothing}`;
    return html`<li
      class="${cx(
        "border-t border-line first:border-t-0",
        i >= MOST && !this._all && "hidden @[600px]:block",
      )}"
    >
      ${
        change
          ? html`<button
              type="button"
              class="${cx(cls, pressable({ hover: "bright" }))}"
              @click=${change}
            >
              ${inner}
            </button>`
          : html`<div class="${cls}">${inner}</div>`
      }
    </li>`;
  }

  // The button goes, so the focus moves to the list it completed.
  private async _showAll(): Promise<void> {
    this._all = true;
    await this.updateComplete;
    this._list?.focus();
  }
}
