/* ================================================================== *
 * fibbers-transfer-plan — the transfers to savings until the goal date:
 * what is moved already, what this period still has to save and one per
 * payday, each with the savings after it. The next one stands out. The
 * amount of this period can be changed in a window.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement, query, state } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@shared/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { canPreview } from "./bank-api";
import { readDayBudget, type DayBudget } from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros, signedEuros } from "./finance/format";
import { icon } from "./finance/icons";
import { actionButton, cardTitle } from "./finance/parts";
import { readSavings, type Savings } from "./finance/savings";
import { saveAmountWindow } from "./finance/windows";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** The sensor that knows what can be chosen for this period. */
const DAY_BUDGET = "sensor.household_day_budget";

// On a phone; the button shows the rest.
const SHOWN = 4;

interface Transfer {
  /** Null for what this period still has to save, whenever that is. */
  date: string | null;
  amount: number;
  takenOut: number;
  done: boolean;
  /** The savings once it is moved; null when the bridge doesn't say. */
  after: number | null;
}

/** The plan; from a bridge without one, what the goal needs per payday. */
function transfers({ plan, goal }: Savings): Transfer[] {
  if (plan.length || !goal) return plan;
  const move = (day: string | null, amount: number): Transfer => ({
    date: day,
    amount,
    takenOut: 0,
    done: false,
    after: null,
  });
  return [
    ...(goal.neededThisPeriod > 0 ? [move(null, goal.neededThisPeriod)] : []),
    ...goal.paydays.map((p) => move(p.date, goal.neededPerPayday)),
  ];
}

/** The transfers to savings, payday by payday. */
@customElement("fibbers-transfer-plan")
export class FibbersTransferPlan extends FinanceCard {
  protected readonly grid = { rows: 7 };

  protected readonly defaultEntity = "sensor.household_savings";

  @state() private _all = false;

  @query("ol") private _list?: HTMLOListElement;

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-transfer-plan" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The savings, and the day budget for the choice of this period. */
  protected watched(): string[] {
    return [...super.watched(), DAY_BUDGET];
  }

  /** A row per transfer, and the buttons. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const savings = readSavings(st.state, st.attributes);
      if (!savings?.goal) return this.empty(t(hl, "money.goal.no_goal"));
      const moves = transfers(savings);
      if (!moves.length) return this.empty(t(hl, "money.transfers.none"));
      const next = moves.findIndex((m) => !m.done);
      return html`${cardTitle(
          t(hl, "money.transfers.title"),
          moves.some((m) => m.after != null)
            ? t(hl, "money.transfers.after")
            : nothing,
        )}
        <ol
          class="m-0 grid list-none grid-cols-1 gap-0.5 p-0 outline-none"
          tabindex="-1"
        >
          ${moves.map((m, i) => this._row(m, i === next, i >= SHOWN))}
        </ol>
        ${this._buttons(moves.length)}`;
    });
  }

  private _row(m: Transfer, next: boolean, late: boolean): TemplateResult {
    const hl = this.hass;
    let ring = "border-muted";
    if (m.done) ring = "border-accent bg-accent text-bg";
    else if (next) ring = "border-accent";
    let says = "";
    if (m.done) says = t(hl, "money.transfers.done");
    else if (next) says = t(hl, "money.transfers.next");
    return html`<li
      class="${cx(
        "min-h-[48px] items-center gap-3 rounded-[12px] px-3",
        late && !this._all ? "hidden @[600px]:flex" : "flex",
        next && "bg-accentbg",
      )}"
    >
      <span
        class="${cx(
          "grid size-6 shrink-0 place-items-center rounded-full border-2",
          ring,
        )}"
        >${m.done ? icon("check", { size: 14, stroke: 3 }) : nothing}
        ${says ? html`<span class="sr-only">${says}</span>` : nothing}</span
      >
      <span class="w-14 shrink-0 text-[14px] text-ink2"
        >${m.date ? date(hl, m.date) : t(hl, "money.transfers.now")}</span
      >
      <span
        class="min-w-0 flex-1 text-[15px] font-semibold tabular-nums text-ink"
        >${signedEuros(hl, m.amount)}${
          m.takenOut
            ? html`,
                <span class="inline-block text-[13px] font-normal text-ink2"
                  >${t(hl, "money.transfers.taken_out", {
                    amount: euros(hl, m.takenOut),
                  })}</span
                >`
            : nothing
        }</span
      >
      ${
        m.after == null
          ? nothing
          : html`<span class="shrink-0 text-[15px] tabular-nums text-ink2"
              ><span class="sr-only">${t(hl, "money.transfers.after")} </span
              ><span>${euros(hl, m.after)}</span></span
            >`
      }
    </li>`;
  }

  private _buttons(count: number): TemplateResult {
    const hl = this.hass;
    const more = count > SHOWN && !this._all;
    const budget = readDayBudget(hl?.states[DAY_BUDGET]?.attributes ?? {});
    const change = canPreview(hl) && budget?.saving ? budget : null;
    if (!more && !change) return html``;
    return html`<div
      class="${cx("flex gap-2.5", !change && "@[600px]:hidden")}"
    >
      ${
        more
          ? html`<span class="flex flex-1 @[600px]:hidden"
              >${actionButton(
                t(hl, "money.transfers.show_all", { count }),
                () => this._showAll(),
                "w-full",
              )}</span
            >`
          : nothing
      }
      ${
        change
          ? actionButton(
              t(hl, "money.transfers.change"),
              () => this._change(change),
              "flex-1 @[600px]:flex-none",
            )
          : nothing
      }
    </div>`;
  }

  // The button goes, so the focus moves to the list it completed.
  private async _showAll(): Promise<void> {
    this._all = true;
    await this.updateComplete;
    this._list?.focus();
  }

  private _change(m: DayBudget): void {
    openFinanceDialog(
      this,
      "save-amount",
      saveAmountWindow(this.hass, m, DAY_BUDGET),
    );
  }
}
