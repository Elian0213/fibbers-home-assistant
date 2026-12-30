/* The savings goal as a circle: 40 blocks for what is saved and the transfers until it is
 * full, with the same transfers as a list. The middle opens what went in and out, a
 * transfer the amount to save then. Then whether we are on pace. */
import { html, nothing, type TemplateResult } from "lit";
import { query, state } from "lit/decorators.js";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { ringShape, type Fill } from "@/foundation/bars";
import { cx, pressable } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { GOAL_BLOCKS, goalBlocks } from "./lib/blocks";
import { readDayBudget } from "./lib/day-budget";
import { openFinanceDialog } from "./lib/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { date, euros, exactEuros, signedEuros } from "./lib/format";
import {
  milestone,
  slices,
  STAGES,
  type Slice,
  type SliceKind,
} from "./lib/goal-circle";
import { icon } from "./lib/icons";
import { pacePart } from "./lib/pace-part";
import { actionButton, bigTitle } from "./lib/parts";
import { placeLabels, type Label, type Stage } from "./lib/ring";
import { readSavings, savingsDialog, type Goal } from "./lib/savings";
import { paydayAmountWindow, saveAmountWindow } from "./lib/windows";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** The sensor that knows whether this period's amount can be chosen. */
const DAY_BUDGET = "sensor.household_day_budget";

// More dates than this around the circle are hard to read, and more rows
// than this on a phone wait behind a button.
const MOST = 8;

/** When each of the `STAGES` shows; the room it gets is on the box around it. */
const SHOWN: Record<number, string> = {
  900: "hidden @[900px]:block",
  358: "hidden @[358px]:block @[900px]:hidden",
  302: "hidden @[302px]:block @[358px]:hidden",
  284: "@[302px]:hidden",
};

// A card narrower than this has the circle, without the dates.
const NARROWEST = 284;

const COLOR: Record<SliceKind, Fill> = {
  next: "mintsoft",
  later: "bar2",
  reaches: "mint",
};

@registerCard(
  "fibbers-savings-circle",
  "Fibbers Savings Circle",
  "The savings goal as a circle, with a slice and a row for every transfer until it is full. Needs Fibbers Bridge 0.14.",
  { docs: "cards-finance-savings-circle", preview: false },
)
export class FibbersSavingsCircle extends FinanceCard {
  protected readonly grid = { rows: 10 };

  protected readonly defaultEntity = "sensor.household_savings";

  // The third column is there only when something is placed in it. The circle spans the rows
  // of the title and the list and makes both higher by as much, so aligned to each other
  // they are in the middle.
  protected readonly surfaceClass =
    "grid grid-cols-1 content-start gap-3.5 @[900px]:grid-cols-[480px_minmax(0,1fr)] @[900px]:gap-x-12 @[900px]:gap-y-3 @[1280px]:auto-cols-fr";

  @state() private _all = false;

  @query("ol") private _list?: HTMLOListElement;

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-savings-circle" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The savings, and the day budget for the choice of this period. */
  protected watched(): string[] {
    return [...super.watched(), DAY_BUDGET];
  }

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
      return html`<div class="@[900px]:col-start-2 @[900px]:self-end">
          ${bigTitle(title)}
        </div>
        ${this._circle(s.balance, s.goal, parts)}
        ${
          parts.length
            ? html`<div class="@[900px]:col-start-2 @[900px]:self-start">
                  ${this._rows(parts, s.goal)}
                </div>
                ${this._pace(s.goal, parts[parts.length - 1])}`
            : nothing
        }`;
    });
  }

  // In the last period before the goal date there is no payday left to compare with.
  private _pace(
    { neededPerPayday, outlook }: Goal,
    last: Slice,
  ): TemplateResult | typeof nothing {
    const habits = outlook?.habits;
    return habits && neededPerPayday
      ? pacePart(this.hass, last.move.date, neededPerPayday, habits)
      : nothing;
  }

  private _circle(balance: number, goal: Goal, parts: Slice[]): TemplateResult {
    const hl = this.hass;
    const drawn = parts.filter((p) => p.to > p.from);
    const block = goal.amount / GOAL_BLOCKS;
    const fills = goalBlocks(balance, goal.amount, parts);
    const labels = drawn.map((p) => ({
      text: date(hl, p.move.date),
      at: (p.from + p.to) / 2,
    }));
    return html`<div
      class="relative mx-auto mb-5 h-[188px] @[900px]:mb-0 w-[250px] max-w-full shrink-0 @[302px]:h-[206px] @[302px]:w-[268px] @[358px]:h-[272px] @[358px]:w-[324px] @[900px]:col-start-1 @[900px]:row-span-2 @[900px]:row-start-1 @[900px]:h-[392px] @[900px]:w-[480px] @[900px]:self-center"
    >
      ${STAGES.map(([from, stage]) => this._drawing(from, stage, fills, labels))}
      <button
        type="button"
        class="${cx(
          "absolute left-1/2 top-1/2 flex size-[80px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-box border-0 bg-transparent p-0 text-ink @[302px]:size-[94px] @[358px]:size-[134px] @[900px]:size-[230px]",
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
          class="font-number text-[22px] leading-[1.1] tabular-nums @[302px]:text-[24px] @[358px]:text-[29px] @[900px]:text-[52px]"
          >${euros(hl, balance)}</span
        >
        <span class="text-small leading-normal text-muted @[900px]:text-[17px]"
          >${t(hl, "money.goal.of", { goal: euros(hl, goal.amount) })}</span
        >
        <span class="sr-only">, ${t(hl, "money.moves.title")}</span>
      </button>
      <p
        class="absolute inset-x-0 top-full m-0 text-center text-caption text-muted"
      >
        ${t(hl, "money.circle.block", {
          amount: Number.isInteger(block)
            ? euros(hl, block)
            : exactEuros(hl, block),
        })}
      </p>
    </div>`;
  }

  /**
   * The circle for one card width. Every width has its own and CSS shows the
   * one that fits, so the first paint is right and nothing has to be measured.
   */
  private _drawing(
    from: number,
    stage: Stage,
    fills: Fill[],
    labels: Label[],
  ): TemplateResult {
    return html`<div
      class="${cx("absolute inset-0", SHOWN[from])}"
      aria-hidden="true"
    >
      ${ringShape(
        fills,
        stage,
        "absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2",
      )}
      <div class="${from === NARROWEST ? "hidden @[284px]:block" : ""}">
        ${placeLabels(labels, stage, MOST).map(
          (l) =>
            html`<span
              class="absolute whitespace-nowrap text-center text-small leading-[20px] text-ink"
              style="left: ${l.left}px; top: ${l.top}px; width: ${l.width}px"
              data-label
              >${l.text}</span
            >`,
        )}
      </div>
    </div>`;
  }

  private _rows(parts: Slice[], { paydays }: Goal): TemplateResult {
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
    // The bridge takes an amount for these; what this period still saves is another one.
    const opens = (payday: string): (() => void) | null =>
      paydays.some((p) => p.date === payday)
        ? () =>
            openFinanceDialog(
              this,
              "payday-amount",
              paydayAmountWindow(hl, payday, this.entityId()),
            )
        : null;
    return html`<ol
        class="m-0 list-none p-0 outline-none"
        tabindex="-1"
        aria-label=${t(hl, "money.circle.list")}
      >
        ${parts.map((p, i) => this._row(p, i, opens(p.move.date) ?? (i ? null : change)))}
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
      "grid min-h-[46px] w-full grid-cols-[16px_58px_minmax(0,1fr)_auto_18px] items-center gap-2 @[358px]:gap-3 border-0 bg-transparent p-0 text-left text-body tabular-nums";
    const inner = html`<span
        class="size-4 rounded-box"
        style="background: var(--color-${COLOR[kind]})"
        aria-hidden="true"
      ></span>
      <span class="whitespace-nowrap text-muted">${date(hl, move.date)}</span>
      <span class="whitespace-nowrap font-bold text-ink"
        >${signedEuros(hl, move.amount)}${
          move.chosen
            ? html`<span
                class="block text-caption font-normal ${move.short > 0 ? "text-orange" : "text-muted"}"
                >${t(hl, `money.circle.own${move.short > 0 ? "_high" : ""}`)}</span
              >`
            : nothing
        }</span
      >
      <span
        class="${cx(
          "font-bold",
          kind === "reaches"
            ? "text-[17px] text-mint @[358px]:text-[20px]"
            : "text-[17px] text-ink",
        )}"
        ><span class="sr-only">${t(hl, "money.transfers.after")} </span
        >${euros(hl, move.after)}</span
      >
      ${change ? icon("open", { cls: "text-muted" }) : nothing}`;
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
