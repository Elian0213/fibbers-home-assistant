/* ================================================================== *
 * fibbers-finance-bills — the bills of this pay period in three tabs: to
 * pay (late first), paid, and all, each with its date and what it costs.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement, state } from "lit/decorators.js";

import { t } from "@shared/i18n";
import { segmented } from "@shared/ui";

import {
  BILL_FILTERS,
  billsFor,
  notSeen,
  readDayBudget,
  type Bill,
  type BillFilter,
  type BillStatus,
} from "../finance/day-budget";
import { DialogBody } from "../finance/dialog-body";
import { date, euros } from "../finance/format";
import { listRow, type Tone } from "../finance/parts";

const TONES: Record<BillStatus, Tone> = {
  late: "over",
  open: "reserved",
  paid: "plain",
};

/** This period's bills and where each one stands. */
@customElement("fibbers-finance-bills")
export class FibbersFinanceBills extends DialogBody {
  protected readonly defaultEntity = "sensor.household_day_budget";

  @state() private _filter: BillFilter = "to_pay";

  /** The tabs, then the tab's bills. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      if (!m?.bills.length) return this.empty(t(hl, "money.bills.none"));
      const shown = billsFor(m.bills, this._filter);
      return html`${segmented<BillFilter>({
        options: BILL_FILTERS.map((f) => ({
          value: f,
          label: t(hl, `money.bills.filter.${f}`),
        })),
        value: this._filter,
        onSelect: (f) => {
          this._filter = f;
          this.pages = 0;
        },
        label: t(hl, "money.bills.filter_label"),
      })}
      ${
        shown.length
          ? html`<div>
              ${this.paged(shown, (b) => this._row(b, m.today.date))}
            </div>`
          : html`<p class="m-0 py-4 text-[15px] text-ink2">
              ${t(hl, `money.bills.none_${this._filter}`)}
            </p>`
      }`;
    });
  }

  private _row(b: Bill, today: string): TemplateResult {
    const hl = this.hass;
    const day = date(hl, b.paidOn ?? b.date);
    const when = {
      late: () => t(hl, "money.bills.late", { days: b.daysLate }),
      paid: () => t(hl, "money.bills.paid", { date: day }),
      open: () =>
        t(hl, notSeen(b, today) ? "money.bills.not_seen" : "money.bills.due", {
          date: day,
        }),
    }[b.status]();
    const sub = b.owner ? `${when} · ${b.owner}` : when;
    return listRow(b.name, euros(hl, b.amount), TONES[b.status], sub);
  }
}
