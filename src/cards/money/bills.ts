/* ================================================================== *
 * fibbers-bills — "Which bills are coming?" The bills of this pay period
 * still to pay, late ones in red and ones not seen yet in amber, from
 * `sensor.household_day_budget`.
 * "All bills" opens the bills dialog with every bill of the period.
 * Takes over fibbers-fixed-costs.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import {
  billsFor,
  notSeen,
  readDayBudget,
  type Bill,
  type DayBudget,
} from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros } from "./finance/format";
import { actionButton, cardTitle, datedRow, type Tone } from "./finance/parts";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

// The next few; the dialog has the rest.
const SHOWN = 4;

/** The bills still to pay this period. */
@customElement("fibbers-bills")
export class FibbersBills extends FinanceCard {
  protected readonly grid = { rows: 5 };

  protected readonly defaultEntity = "sensor.household_day_budget";

  static getStubConfig(): FinanceCardConfig {
    return { type: "custom:fibbers-bills" };
  }

  static getConfigElement(): LovelaceCardEditor {
    return formEditor(SCHEMA);
  }

  /** The question, what is still to pay, the next bills and the button. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      if (!m?.bills.length) return this.empty(t(this.hass, "money.bills.none"));
      return this._bills(m);
    });
  }

  private _bills(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const toPay = billsFor(m.bills, "to_pay");
    const toKeep = m.billTotals?.toKeep ?? 0;
    return html`${cardTitle(
        t(hl, "money.bills.title"),
        m.period && toPay.length
          ? html`<span class="text-[13px] text-ink2"
              >${t(hl, "money.bills.until", {
                amount: euros(hl, toKeep),
                date: date(hl, m.period.end),
              })}</span
            >`
          : nothing,
      )}
      ${
        toPay.length
          ? html`<div>
              ${toPay.slice(0, SHOWN).map((b) => this._row(b, m.today.date))}
            </div>`
          : html`<p class="m-0 text-[15px] text-ink2">
              ${t(hl, "money.bills.all_paid")}
            </p>`
      }
      <div class="mt-auto">
        ${actionButton(
          t(hl, "money.bills.all", { count: m.bills.length }),
          () =>
            openFinanceDialog(this, "bills", {
              title: t(hl, "money.bills.dialog_title", {
                amount: euros(hl, toKeep),
              }),
              params: { entity: this.entityId() },
            }),
        )}
      </div>`;
  }

  private _row(b: Bill, today: string): TemplateResult {
    const hl = this.hass;
    const late = b.status === "late";
    const unseen = notSeen(b, today);
    const sub = [
      late ? t(hl, "money.bills.late", { days: b.daysLate }) : "",
      unseen ? t(hl, "money.bills.not_seen_short") : "",
      b.owner ?? "",
    ]
      .filter(Boolean)
      .join(" · ");
    let tone: Tone = "plain";
    if (late) tone = "over";
    else if (unseen) tone = "reserved";
    return datedRow(date(hl, b.date), b.name, euros(hl, b.amount), tone, sub);
  }
}
