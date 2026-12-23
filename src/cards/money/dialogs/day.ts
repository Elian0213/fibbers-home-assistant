/* ================================================================== *
 * fibbers-finance-day — one day of fibbers-week: what comes in and what
 * goes out that day, bills and the transfer to savings. Its budget, in the
 * title, already counts them. Of a past day the payments that count, which add
 * up to the title, and below them the fixed costs, which don't.
 * ================================================================== */
import { html, type TemplateResult } from "lit";
import { customElement } from "lit/decorators.js";

import { t } from "@shared/i18n";

import type { DaysResult, TxItem } from "../bank-api";
import { billRowName } from "../finance/bill-groups";
import { readDayBudget, type Income } from "../finance/day-budget";
import { dayEvents, type DayEvent } from "../finance/day-events";
import { DialogBody, type DialogBodyConfig } from "../finance/dialog-body";
import { euros, exactEuros, signedEuros } from "../finance/format";
import { incomeName } from "../finance/labels";
import { paymentWhat, row, rowSection, TONE } from "../finance/parts";
import { canChange, changeCategory } from "../finance/payments";
import { BridgeQuery } from "../finance/store";

interface DayConfig extends DialogBodyConfig {
  /** The day, "YYYY-MM-DD". */
  date: string;
  /** Whether it is over: what was spent, not what is planned. */
  past?: boolean;
}

/** What one day holds, or what it spent. */
@customElement("fibbers-finance-day")
export class FibbersFinanceDay extends DialogBody<DayConfig> {
  protected readonly defaultEntity = "sensor.household_day_budget";

  private _spent = new BridgeQuery(this, () => {
    const { past, date } = this.config ?? {};
    return past && date ? ["days", { start: date, end: date }] : null;
  });

  /** What comes in, then what goes out; of a past day its payments. */
  protected content(): TemplateResult {
    if (this.config.past)
      return this.withQuery(this._spent, (found) => this._past(found));
    return this.withSensor((st) => {
      const hl = this.hass;
      const m = readDayBudget(st.attributes);
      const d = m?.days.find((x) => x.date === this.config.date);
      if (!m || !d) return this.empty(t(hl, "money.day.unknown"));
      const events = dayEvents(m, d);
      const comesIn = events.flatMap((e) =>
        e.kind === "income" ? [this._income(e.income)] : [],
      );
      const goesOut = events.flatMap((e) => this._out(e));
      if (!comesIn.length && !goesOut.length)
        return this._note(t(hl, "money.day.quiet"));
      return html`${this._section("in", comesIn)}
      ${this._section("out", goesOut)}
      ${
        d.budget > 0
          ? this._note(t(hl, "money.day.note", { amount: euros(hl, d.budget) }))
          : ""
      }`;
    });
  }

  private _past({
    days: [d],
    payments = [],
    fixed_costs: fixed = [],
  }: DaysResult): TemplateResult {
    const hl = this.hass;
    if (!d) return this._note(t(hl, "money.week.nothing"));
    const open = d.unbooked
      ? row(
          t(hl, "money.calc.line.unbooked"),
          signedEuros(hl, -d.unbooked, true),
          { end: "none" },
        )
      : "";
    const counted = payments.length || open;
    return html`${
      counted
        ? html`<div>${open}${payments.map((tx) => this._payment(tx))}</div>`
        : this._note(t(hl, "money.week.nothing"))
    }
    ${d.complete ? "" : this._note(t(hl, "money.week.more"))}
    ${
      fixed.length
        ? rowSection(
            t(hl, "money.week.fixed_costs"),
            "",
            fixed.map((tx) => this._payment(tx)),
          )
        : ""
    }`;
  }

  // The same window as from a list of payments, for who may change it.
  private _payment(tx: TxItem): TemplateResult {
    const hl = this.hass;
    const change = canChange(hl, tx);
    return row(tx.title, signedEuros(hl, tx.amount, true), {
      sub: [paymentWhat(hl, tx), tx.time].filter(Boolean).join(", "),
      end: change ? "open" : "none",
      onTap: change
        ? () => this.openOver("change-category", changeCategory(hl, tx))
        : undefined,
    });
  }

  private _section(
    key: "in" | "out",
    rows: TemplateResult[],
  ): TemplateResult | string {
    return rows.length
      ? rowSection(t(this.hass, `money.calc.${key}`), "", rows)
      : "";
  }

  private _income(income: Income): TemplateResult {
    const hl = this.hass;
    return row(incomeName(hl, income), exactEuros(hl, income.amount), {
      tone: TONE.good.text,
    });
  }

  private _out(e: DayEvent): TemplateResult[] {
    const hl = this.hass;
    if (e.kind === "bill") {
      const owners = new Set(e.bill.parts.map((b) => b.owner).filter(Boolean));
      return [
        row(billRowName(hl, e.bill), signedEuros(hl, -e.bill.total, true), {
          sub: [...owners].join(", "),
        }),
      ];
    }
    if (e.kind === "savings")
      return [
        row(t(hl, "money.day.savings"), signedEuros(hl, -e.amount, true), {
          tone: TONE.savings.text,
        }),
      ];
    return [];
  }

  private _note(text: string): TemplateResult {
    return html`<p class="m-0 text-[14px] leading-normal text-ink2">
      ${text}
    </p>`;
  }
}
