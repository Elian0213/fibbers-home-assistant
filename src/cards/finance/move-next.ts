/* The next transfers, from the bridge: to savings, to an account that can't pay its
 * fixed costs until payday, or back to it from the account set aside for those. The
 * first one is large. */
import { html, type TemplateResult } from "lit";

import { registerCard } from "@core/register";
import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import { cx } from "@/foundation/variants";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { daysBetween } from "./bank-format";
import { readDayBudget } from "./lib/day-budget";
import { FinanceCard, type FinanceCardConfig } from "./lib/finance-card";
import { date, euros } from "./lib/format";
import { icon } from "./lib/icons";
import { bigTitle } from "./lib/parts";
import { readMoves, type NextMove } from "./lib/savings";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

/** The sensor that knows which day it is for the bridge. */
const DAY_BUDGET = "sensor.household_day_budget";

const NEAR = ["today", "tomorrow"];

/** The money for it is there: nothing runs short. */
const isReady = (m: NextMove): boolean => m.to === "savings" || !!m.from;

@registerCard(
  "fibbers-move-next",
  "Fibbers Move Next",
  "What to move next, when and where: to savings, or to an account that can't pay its fixed costs. Needs Fibbers Bridge 0.14.",
  { docs: "cards-finance-move-next", preview: false },
)
export class FibbersMoveNext extends FinanceCard {
  protected readonly grid = { rows: 5 };

  protected readonly defaultEntity = "sensor.household_savings";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-move-next" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The moves, and the day budget for its day. */
  protected watched(): string[] {
    return [...super.watched(), DAY_BUDGET];
  }

  protected content(): TemplateResult {
    // Without a savings balance the sensor is unknown, and can still have moves.
    const st = this.hass?.states[this.entityId()];
    const moves = st ? readMoves(st.attributes) : [];
    if (st?.state === "unknown" && moves.length) return this._moves(moves);
    return this.withSensor(() => this._moves(moves));
  }

  private _moves(moves: NextMove[]): TemplateResult {
    const hl = this.hass;
    return html`${bigTitle(t(hl, "money.move.title"))}
    ${
      moves.length
        ? html`<ol class="m-0 list-none p-0">
            ${moves.map((m, i) => (i ? this._row(m, i) : this._first(m)))}
          </ol>`
        : this.empty(t(hl, "money.move.none"))
    }`;
  }

  /** "Today", "Tomorrow" or "7 Mar". */
  private _when(m: NextMove): string {
    const hl = this.hass;
    const st = hl?.states[DAY_BUDGET];
    const today = st && readDayBudget(st.attributes)?.today.date;
    const near = today && NEAR[daysBetween(today, m.date)];
    return near ? t(hl, `money.move.${near}`) : date(hl, m.date);
  }

  private _arrow(size: number, tone: string): TemplateResult {
    return html`${icon("arrow", { size, stroke: 2.8, cls: tone })}<span
        class="sr-only"
        >${t(this.hass, "money.move.to")}</span
      >`;
  }

  private _where(m: NextMove, small: string): TemplateResult {
    const hl = this.hass;
    if (m.to === "savings")
      return html`<span class="min-w-0">${t(hl, "money.move.savings")}</span>`;
    return html`<span class="min-w-0 break-words"
      >${m.account}
      <span class="${cx("whitespace-nowrap font-normal text-ink2", small)}"
        >${
          m.from
            ? t(hl, "money.move.from", { account: m.from })
            : t(hl, "money.move.for_bills")
        }</span
      ></span
    >`;
  }

  private _first(m: NextMove): TemplateResult {
    const ready = isReady(m);
    const tone = ready ? "text-blueink" : "text-amber";
    return html`<li
      class="${cx(
        "mb-2 rounded-[16px] border-2 px-4 py-3.5",
        ready ? "border-blue bg-bluebg" : "border-amber bg-amberbg",
      )}"
    >
      <span class="block text-[15px] text-ink">${this._when(m)}</span>
      <span
        class="flex items-center gap-3 text-[21px] font-bold leading-normal text-ink @[400px]:text-title"
      >
        <span class="${cx("whitespace-nowrap tabular-nums", tone)}"
          >${euros(this.hass, m.amount)}</span
        >
        ${this._arrow(26, tone)} ${this._where(m, "text-[15px]")}
      </span>
    </li>`;
  }

  private _row(m: NextMove, i: number): TemplateResult {
    const tone = isReady(m) ? "text-blueink" : "text-amber";
    return html`<li
      class="${cx(
        "grid min-h-[48px] grid-cols-[66px_62px_20px_minmax(0,1fr)] items-center gap-x-2.5 py-1 text-body text-ink",
        i > 1 && "border-t border-line",
      )}"
    >
      <span class="whitespace-nowrap text-[15px] text-ink2"
        >${this._when(m)}</span
      >
      <span
        class="${cx("whitespace-nowrap text-right font-bold tabular-nums", tone)}"
        >${euros(this.hass, m.amount)}</span
      >
      ${this._arrow(20, tone)} ${this._where(m, "text-small")}
    </li>`;
  }
}
