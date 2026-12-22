/* ================================================================== *
 * fibbers-bills — the next bills of this pay period, a late one marked,
 * from `sensor.household_day_budget`. The parts of one bill due on a day
 * are one row. Every row, and the button, opens the bills of the period.
 * ================================================================== */
import { html, nothing, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { formEditor } from "@core/editor";
import { t } from "@shared/i18n";
import type { LovelaceCardEditor } from "@/types/home-assistant";

import { billRowName, groupBills, type BillRow } from "./finance/bill-groups";
import { billsFor, readDayBudget, type DayBudget } from "./finance/day-budget";
import { openFinanceDialog } from "./finance/dialog-body";
import { FinanceCard, type FinanceCardConfig } from "./finance/finance-card";
import { date, euros } from "./finance/format";
import { actionButton, cardTitle, lineRow, pill } from "./finance/parts";
import { billsWindow } from "./finance/windows";

const SCHEMA = [{ name: "entity", selector: { entity: { domain: "sensor" } } }];

// The next few; the window has the rest.
const SHOWN = 5;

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

  /** What is still to pay, the next bills and the button. */
  protected content(): TemplateResult {
    return this.withSensor((st) => {
      const m = readDayBudget(st.attributes);
      if (!m?.bills.length) return this.empty(t(this.hass, "money.bills.none"));
      return this._bills(m);
    });
  }

  private _bills(m: DayBudget): TemplateResult {
    const hl = this.hass;
    const toPay = groupBills(billsFor(m.bills, "to_pay"), { sameDay: true });
    const open = (): void => this._open(m);
    return html`${cardTitle(
        t(hl, "money.bills.title"),
        toPay.length ? euros(hl, m.billTotals?.toKeep ?? 0) : nothing,
      )}
      ${
        toPay.length
          ? html`<ul class="m-0 list-none p-0">
              ${toPay.slice(0, SHOWN).map((r) => this._row(r, open))}
            </ul>`
          : html`<p class="m-0 text-[15px] text-ink2">
              ${t(hl, "money.bills.all_paid")}
            </p>`
      }
      <div>
        ${actionButton(
          t(hl, "money.bills.all_n", { count: m.bills.length }),
          open,
          "w-full @[600px]:w-auto",
        )}
      </div>`;
  }

  private _row(r: BillRow, open: () => void): TemplateResult {
    const hl = this.hass;
    return lineRow(
      date(hl, r.start),
      billRowName(hl, r),
      euros(hl, r.total),
      open,
      {
        mark: r.parts.some((b) => b.status === "late")
          ? pill(t(hl, "money.bills.group.late"), "over")
          : nothing,
      },
    );
  }

  private _open(m: DayBudget): void {
    openFinanceDialog(
      this,
      "bills",
      billsWindow(this.hass, m, this.entityId()),
    );
  }
}
