/* ================================================================== *
 * fibbers-finance-bills — the bills of this pay period: late first, then
 * open, then paid, each with its date and what it costs.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import {
  readDayBudget,
  type Bill,
  type BillStatus,
} from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import { date, euros } from "../finance/format";
import { listRow, type Tone } from "../finance/parts";

const ORDER: BillStatus[] = ["late", "open", "paid"];

const TONES: Record<BillStatus, Tone> = {
  late: "over",
  open: "reserved",
  paid: "plain",
};

/** This period's bills and where each one stands. */
@customElement("fibbers-finance-bills")
export class FibbersFinanceBills extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  /** Every bill of the period, late ones on top. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const bills = readDayBudget(st.attributes)?.bills ?? [];
      if (!bills.length) return this.empty(t(hl, "money.bills.none"));
      const sorted = [...bills].sort(
        (a, b) =>
          ORDER.indexOf(a.status) - ORDER.indexOf(b.status) ||
          a.date.localeCompare(b.date),
      );
      return html`<div>${this.paged(sorted, (b) => this._row(b))}</div>`;
    });
  }

  private _row(b: Bill): TemplateResult {
    const hl = this.hass;
    const when = {
      late: () => t(hl, "money.bills.late", { days: b.daysLate }),
      open: () => t(hl, "money.bills.due", { date: date(hl, b.date) }),
      paid: () =>
        t(hl, "money.bills.paid", { date: date(hl, b.paidOn ?? b.date) }),
    }[b.status]();
    const sub = b.owner ? `${when} · ${b.owner}` : when;
    return listRow(b.name, euros(hl, b.amount), TONES[b.status], sub);
  }
}
